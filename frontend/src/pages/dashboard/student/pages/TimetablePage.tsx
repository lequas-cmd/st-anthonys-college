// =============================================================================
// Saint Anthony's – Student Dashboard v2 Timetable Page
// Uses dashboard-v2 CSS system (sv-* classes). Preserves all API calls and data logic.
// =============================================================================

import React, { useEffect, useState } from "react";
import { apiRequest } from "../../../../services/api";
import SkeletonLoader from "../../../../components/SkeletonLoader";
import { StudentTimetableResponse, formatTimeRange, statusTone } from "../../student/utils/studentPortal";
type Props = {
  studentId: number;
  studentName: string;
};

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function TimetablePage({ studentId, studentName }: Props) {
  const [data, setData] = useState<StudentTimetableResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadTimetable = async () => {
      try {
        const payload = await apiRequest<StudentTimetableResponse>("/dashboard/student/timetable");
        if (active) {
          setData(payload);
          setError(null);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load your timetable.");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadTimetable();
    return () => { active = false; };
  }, []);

  if (loading) return <SkeletonLoader />;
  if (error) return <div className="sv-alert-panel"><strong>Live data unavailable:</strong> {error}</div>;
  if (!data) return null;

  const entriesByDay: Record<number, NonNullable<StudentTimetableResponse["entries"]>[number][]> = {};
  for (const e of data.entries) {
    if (!entriesByDay[e.weekday]) entriesByDay[e.weekday] = [];
    entriesByDay[e.weekday].push(e);
  }

  return (
    <>
      <section className="sv-card" aria-labelledby="tt-h">
        <div className="sv-card-heading">
          <div>
            <h3 id="tt-h">Timetable</h3>
            <p>Your weekly class schedule for the current term.</p>
          </div>
        </div>

        {data.entries.length === 0 ? (
          <p className="sv-empty">No timetable entries have been scheduled for your courses yet.</p>
        ) : (
          <div className="sv-st-timetable-wrap">
            <div className="sv-st-week">
              {DAYS.map((day, i) => {
                const weekday = i + 1;
                const dayEntries = entriesByDay[weekday] ?? [];
                const isToday = weekday === new Date().getDay() || weekday === ((new Date().getDay() + 6) % 7) + 1;
                return (
                  <section key={day} className={`sv-st-weekcol${isToday ? " is-today" : ""}`}>
                    <header>
                      <b>{day}</b>
                      <span>{dayEntries.length} class{dayEntries.length === 1 ? "" : "es"}</span>
                    </header>
                    <div className="sv-st-weekitems">
                      {dayEntries.length === 0 ? (
                        <p className="sv-empty">No classes</p>
                      ) : (
                        dayEntries.map((entry) => (
                          <article
                            key={entry.id}
                            className={`sv-st-chip${isToday ? " is-selected" : ""}`}
                          >
                            <span className="sv-st-chip-time">{formatTimeRange(entry.starts_at, entry.ends_at)}</span>
                            <span className="sv-st-chip-title">
                              <strong>{entry.course_code}</strong>
                              <span>{entry.course_title}</span>
                            </span>
                            <span className="sv-st-chip-room">{entry.room || "Room TBA"}</span>
                            <span className={`sv-badge ${statusTone(entry.status)}`}>{entry.status}</span>
                          </article>
                        ))
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="sv-card" aria-labelledby="list-h">
        <div className="sv-card-heading">
          <div><h3 id="list-h">All classes (chronological)</h3><p>Ordered by day and start time.</p></div>
        </div>
        {data.entries.length === 0 ? (
          <p className="sv-empty">No timetable entries to display.</p>
        ) : (
          <table className="sv-table sv-st-restable" aria-label="Timetable entries">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Course</th>
                <th scope="col">Time</th>
                <th scope="col">Room</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((e) => (
                <tr key={e.id}>
                  <td data-label="Day">{DAYS[e.weekday - 1]}</td>
                  <td data-label="Course">
                    <strong>{e.course_code}</strong>
                    <small className="sv-st-block">{e.course_title}</small>
                  </td>
                  <td data-label="Time">{formatTimeRange(e.starts_at, e.ends_at)}</td>
                  <td data-label="Room">{e.room || "Room TBA"}</td>
                  <td data-label="Status">
                    <span className={`sv-badge ${statusTone(e.status)}`}>{e.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
