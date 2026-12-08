// Headlines of the 2025 results (scripts/lib/headlines.mjs): Tier 1 only,
// the verified statement with words removed, proven by checkHeadline.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkHeadline,
  organizationAliases,
  tier1Headline,
  tokens,
  verbFollows,
} from "../scripts/lib/headlines.mjs";

const wfp = organizationAliases({
  code: "WFP",
  names: ["WFP", "World Food Programme"],
});
const statement =
  "WFP reached 121 million people in 2025; women and children were the majority of beneficiaries.";
const check = (headline, extra = {}) =>
  checkHeadline({
    statement,
    headline,
    periodLabel: null,
    aliases: wfp,
    ...extra,
  });

test("tier 1: removes the subject and the plain year phrase only", () => {
  assert.equal(
    tier1Headline({ statement, periodLabel: null, aliases: wfp }),
    "Reached 121 million people; women and children were the majority of beneficiaries.",
  );
  assert.equal(
    tier1Headline({
      statement:
        "In 2025, UNOPS implemented more than 1,100 projects across over 130 countries.",
      periodLabel: null,
      aliases: ["UNOPS"],
    }),
    "Implemented more than 1,100 projects across over 130 countries.",
  );
  // A modifier keeps the name (review V6 #5): "The OPCW Secretariat".
  assert.equal(
    tier1Headline({
      statement: "The OPCW Secretariat ran 111 activities.",
      periodLabel: null,
      aliases: ["OPCW"],
    }),
    null,
  );
  // A period label: "in 2025" is part of the claim and stays.
  assert.equal(
    tier1Headline({
      statement: "Trained 400 people in 2025.",
      periodLabel: "2024–25",
      aliases: ["X"],
    }),
    null,
  );
  // A shared subject keeps the name (the credit); "in 2025 alone" stays.
  assert.equal(
    tier1Headline({
      statement: "UNEP and UNDP removed 22,000 tonnes of debris.",
      periodLabel: null,
      aliases: ["UNEP"],
    }),
    null,
  );
  assert.equal(
    tier1Headline({
      statement: "Events reached 1,000 participants in 2025 alone.",
      periodLabel: null,
      aliases: ["ITU"],
    }),
    null,
  );
});

test("tier 1: safer rules of review V2 (#1–#3)", () => {
  // #1 "in 2025" in the middle of a clause stays (OPCW-2025-01).
  assert.equal(
    tier1Headline({
      statement:
        "The OPCW verified that destruction was complete at the one facility still operating in 2025, in the United States.",
      periodLabel: null,
      aliases: ["OPCW"],
    }),
    null,
  );
  // #1 at the end of a clause with another year: stays (UN-Women-2025-07).
  assert.equal(
    tier1Headline({
      statement: "Reports rose from 61 countries in 2021 to 125 in 2025.",
      periodLabel: null,
      aliases: ["UN Women"],
    }),
    null,
  );
  // At the end of a clause with no other year: it goes.
  assert.equal(
    tier1Headline({
      statement: "IOM shelter operations reached 7.3 million people in 2025.",
      periodLabel: null,
      aliases: ["IOM"],
    }),
    "IOM shelter operations reached 7.3 million people.",
  );
  // #2 no removal before a capitalised word (an official name).
  assert.equal(
    tier1Headline({
      statement: "IMO's Legal Committee adopted guidelines.",
      periodLabel: null,
      aliases: ["IMO"],
    }),
    null,
  );
  assert.equal(
    checkHeadline({
      statement: "IMO's Legal Committee adopted guidelines.",
      headline: "Legal Committee adopted guidelines.",
      periodLabel: null,
      aliases: ["IMO"],
    }).ok,
    false,
  );
  // #3 "The <ORG> <Name>" keeps the name, except Secretariat and Office.
  assert.equal(
    tier1Headline({
      statement: "The WTO Trade Policy Review Body examined 16 members.",
      periodLabel: null,
      aliases: ["WTO"],
    }),
    null,
  );
  assert.equal(
    checkHeadline({
      statement: "The ITU Academy tripled its community.",
      headline: "The Academy tripled its community.",
      periodLabel: null,
      aliases: ["ITU"],
    }).ok,
    false,
  );
});

test("tier 1 check: accepts proven removals only", () => {
  assert.deepEqual(
    check(
      "Reached 121 million people; women and children were the majority of beneficiaries.",
    ),
    { ok: true },
  );
  // A changed number.
  assert.equal(
    check(
      "Reached 120 million people; women and children were the majority of beneficiaries.",
    ).ok,
    false,
  );
  // A dropped qualifier or other word.
  assert.equal(
    check("Reached 121 million people; women and children were the majority.")
      .ok,
    false,
  );
  // Removing fewer words is still Tier 1 (here only the name).
  assert.equal(
    check(
      "Reached 121 million people in 2025; women and children were the majority of beneficiaries.",
    ).ok,
    true,
  );
  // A kept name with a removed year: not the subject removal.
  assert.equal(
    check(
      "WFP reached 121 million people; women and children were the majority of beneficiaries.",
      { periodLabel: "2024–25" },
    ).ok,
    false,
  );
  // A rewrite ("most" for "the majority of") is Tier 2, never Tier 1.
  assert.equal(
    check("Reached 121 million people; most were women and children.").ok,
    false,
  );
  // The name may go only at the start, and not from a shared subject.
  assert.equal(
    checkHeadline({
      statement: "Helped 4 countries with WFP support.",
      headline: "Helped 4 countries with support.",
      periodLabel: null,
      aliases: wfp,
    }).ok,
    false,
  );
  assert.equal(
    checkHeadline({
      statement: "WFP and its partners supported 6.2 million people.",
      headline: "And its partners supported 6.2 million people.",
      periodLabel: null,
      aliases: wfp,
    }).ok,
    false,
  );
});

test("tokens keep numbers whole and split the possessive", () => {
  assert.deepEqual(tokens("WHO's 1,100 projects (26.3%)"), [
    "WHO",
    "'s",
    "1,100",
    "projects",
    "(",
    "26.3",
    "%",
    ")",
  ]);
  assert.ok(
    !organizationAliases({ code: "UN Secretariat", names: ["UN"] }).includes(
      "UN",
    ),
  );
});

test("tier 1: the name goes only before a verb (review V6 #5)", () => {
  const cut = (statement, aliases) =>
    tier1Headline({ statement, periodLabel: null, aliases });
  // "'s" or a noun after the name: it stays (PAHO-2025-02, WHO-2025-04).
  assert.equal(
    cut("PAHO's surveillance system analyzed 2.1 million signals.", ["PAHO"]),
    null,
  );
  assert.equal(cut("IARC modelling of a vaccine was used.", ["IARC"]), null);
  assert.equal(cut("UNDP seed funding reached 9 countries.", ["UNDP"]), null);
  // A verb, also after "also": it goes.
  assert.equal(
    cut("WFP also delivered food.", ["WFP"]),
    "Also delivered food.",
  );
  assert.equal(cut("UNDP led 90 dialogues.", ["UNDP"]), "Led 90 dialogues.");
  assert.equal(verbFollows(["surveillance", "system"]), false);
  assert.equal(verbFollows(["supported", "x"]), true);
  // The checker rejects the old noun-phrase cut.
  assert.equal(
    checkHeadline({
      statement: "PAHO's surveillance system analyzed 2.1 million signals.",
      headline: "Surveillance system analyzed 2.1 million signals.",
      periodLabel: null,
      aliases: ["PAHO"],
    }).ok,
    false,
  );
});
