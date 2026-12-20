import type { Mission } from "@/lib/peacekeeping";
import { printed, supportMatrix, supportMeasures } from "@/lib/peacekeeping";
import styles from "./peacekeeping.module.css";

/** The standard mission support indicators of 2024/25, missions in rows.
 * Kept apart from the results: they measure the mission's administration,
 * not its work in the country. */
export function SupportTable({ missions }: { missions: Mission[] }) {
  const rows = supportMatrix(missions);
  return (
    <div className={styles.tableWrap}>
      <table className={styles.supportTable}>
        <caption className="sr-only">
          Mission support indicators, actual 2024/25
        </caption>
        <thead>
          <tr>
            <th scope="col">Mission</th>
            {supportMeasures.map((m) => (
              <th key={m.id} scope="col">
                {m.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ mission, cells }) => (
            <tr key={mission.id}>
              <th scope="row">{mission.acronym}</th>
              {cells.map((cell, i) => (
                <td
                  key={supportMeasures[i].id}
                  title={cell?.indicator.text}
                  className={
                    cell?.latest?.kind !== "actual" ? styles.muted : undefined
                  }
                >
                  {cell?.latest ? printed(cell.latest) : "–"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
