// =============================================================================
// Saint Anthony's – Student Grade Report
// Migration of stitch-exports/student/grade-report.html into React + TypeScript.
// Data: GET /dashboard/student/grades (courses, grading, term) and
//       GET /dashboard/student/home (trainee context + cumulative GPA).
// Styles scoped under .sgr (grade-report.css). No Tailwind.
// =============================================================================

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  BookOpen,
  ChevronDown,
  Download,
  GraduationCap,
  Info,
  Layers,
  ListOrdered,
  MessageSquare,
  Printer,
  X,
} from "lucide-react";
import { apiRequest } from "../../../../services/api";
import SkeletonLoader from "../../../../components/SkeletonLoader";
import {
  StudentAssessment,
  StudentGradesResponse,
  StudentHomeResponse,
  assessmentTypeLabel,
  formatPercent,
  formatShortDate,
} from "../../student/utils/studentPortal";
import "../../../../styles/dashboard-v2/student/grade-report.css";

type Props = {
  studentId: number;
  studentName: string;
};

type Course = NonNullable<StudentGradesResponse["courses"]>[number];

/* ---------- calculations ---------- */

/** Quality points for a course = grade point × credit hours (credit-hour weighting). */
function courseQualityPoints(course: Course): number | null {
  if (course.grade_point == null || !course.credit_hours) return null;
  return Number(course.grade_point) * Number(course.credit_hours);
}

/** Weighted contribution of one assessment to the course percent (percent × weight / 100). */
function assessmentWeightedPoints(a: StudentAssessment): number | null {
  if (a.percent == null || a.weight_percent == null) return null;
  return (Number(a.percent) * Number(a.weight_percent)) / 100;
}

function markTone(percent: number | null): string {
  if (percent == null) return "";
  if (percent >= 85) return "sgr-grade-badge--good";
  if (percent >= 60) return "";
  return "sgr-grade-badge--warn";
}

/* ---------- Course detail modal ---------- */
function CourseModal({ course, onClose }: { course: Course; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const qp = courseQualityPoints(course);
  const graded = course.percent != null;

  return (
    <div
      className="sgr-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sgr-modal" role="dialog" aria-modal="true" aria-labelledby="sgr-modal-title">
        <div className="sgr-modal-header">
          <div>
            <div className="sgr-modal-code">{course.course_code}</div>
            <h2 className="sgr-modal-title" id="sgr-modal-title">
              {course.course_title}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="sgr-modal-close"
            aria-label="Close course details"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="sgr-modal-body">
          <div className="sgr-modal-meta">
            <div>
              <div className="label">Section</div>
              <div className="value">{course.section || "—"}</div>
            </div>
            <div>
              <div className="label">Instructor</div>
              <div className="value">{course.teacher ?? "Not assigned"}</div>
            </div>
            <div>
              <div className="label">Semester</div>
              <div className="value">{course.semester_name}</div>
            </div>
            <div>
              <div className="label">Academic Year</div>
              <div className="value">{course.academic_year}</div>
            </div>
          </div>

          <div className="sgr-result-strip">
            <div className="sgr-result-item">
              <div className="label">Final Mark</div>
              <div className="value">{graded ? formatPercent(course.percent) : "—"}</div>
            </div>
            <div className="sgr-result-item">
              <div className="label">Letter Grade</div>
              <div className="value value--secondary">{course.letter_grade ?? "Pending"}</div>
            </div>
            <div className="sgr-result-item">
              <div className="label">Credit Hours</div>
              <div className="value">{course.credit_hours}</div>
            </div>
            <div className="sgr-result-item">
              <div className="label">Grade Point</div>
              <div className="value">{course.grade_point != null ? course.grade_point.toFixed(2) : "—"}</div>
            </div>
          </div>

          <div>
            <h3 className="sgr-assess-title">
              <ListOrdered size={18} aria-hidden="true" />
              Continuous Assessment Breakdown
            </h3>
            {course.assessments.length === 0 ? (
              <p className="sgr-empty">No published assessments for this course.</p>
            ) : (
              <div className="sgr-assess-scroll">
                <table className="sgr-assess-table">
                  <thead>
                    <tr>
                      <th scope="col">Assessment</th>
                      <th scope="col">Type</th>
                      <th scope="col" className="num">Obtained</th>
                      <th scope="col" className="num">Max</th>
                      <th scope="col" className="num">Weight</th>
                      <th scope="col" className="num">Weighted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {course.assessments.map((a) => {
                      const wp = assessmentWeightedPoints(a);
                      const unpublished = a.percent == null;
                      return (
                        <tr key={a.grade_id}>
                          <td>
                            <div className="sgr-assess-name">{a.title}</div>
                            <div className="sgr-assess-type">
                              {a.due_date ? `Due ${formatShortDate(a.due_date)}` : "No due date"}
                            </div>
                          </td>
                          <td>{assessmentTypeLabel(a.type)}</td>
                          <td className="num">
                            {unpublished ? (
                              <span className="sgr-muted-cell">—</span>
                            ) : (
                              <span className="sgr-assess-score">{a.score}</span>
                            )}
                          </td>
                          <td className="num sgr-muted-cell">{a.max_score}</td>
                          <td className="num">{a.weight_percent > 0 ? `${a.weight_percent}%` : "—"}</td>
                          <td className="num">
                            {wp != null ? (
                              <span className="sgr-assess-score">{wp.toFixed(2)}</span>
                            ) : (
                              <span className="sgr-muted-cell">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="sgr-metric-sub" style={{ marginTop: 8 }}>
              Weighted = assessment percent × weight. Unpublished assessments are not counted as zero.
              {qp != null ? ` Course quality points: ${qp.toFixed(2)}.` : ""}
            </p>
          </div>

          <div className="sgr-feedback">
            <div className="sgr-feedback-label">
              <MessageSquare size={14} aria-hidden="true" />
              Instructor Feedback
            </div>
            <div className="sgr-feedback-text">
              No instructor feedback is available for this course in the current results feed.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Page ---------- */
export default function GradesPage({ studentName }: Props) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [grading, setGrading] = useState<StudentGradesResponse["grading"] | null>(null);
  const [term, setTerm] = useState<StudentGradesResponse["term"]>(null);
  const [home, setHome] = useState<StudentHomeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [year, setYear] = useState<string>("");
  const [semester, setSemester] = useState<string>("");
  const [selected, setSelected] = useState<Course | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [grades, homeData] = await Promise.all([
          apiRequest<StudentGradesResponse>("/dashboard/student/grades"),
          apiRequest<StudentHomeResponse>("/dashboard/student/home").catch(() => null),
        ]);
        if (!active) return;
        setCourses(grades.courses ?? []);
        setGrading(grades.grading ?? null);
        setTerm(grades.term ?? null);
        setHome(homeData);
        setError(null);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load your grade report.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  /* Unique academic years / semesters derived from real enrolled courses. */
  const years = useMemo(() => {
    const set = new Set<string>();
    for (const c of courses) if (c.academic_year) set.add(c.academic_year);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [courses]);

  const semesters = useMemo(() => {
    const set = new Set<string>();
    for (const c of courses) if (c.academic_year === year && c.semester_name) set.add(c.semester_name);
    return Array.from(set);
  }, [courses, year]);

  /* Reconcile selection when data loads or filters change. */
  useEffect(() => {
    if (years.length === 0) return;
    const preferredYear = term?.academic_year && years.includes(term.academic_year) ? term.academic_year : years[0];
    if (!year || !years.includes(year)) {
      setYear(preferredYear);
      return;
    }
  }, [years, term, year]);

  useEffect(() => {
    if (semesters.length === 0) return;
    const preferred = term?.name && semesters.includes(term.name) ? term.name : semesters[0];
    if (!semester || !semesters.includes(semester)) setSemester(preferred);
  }, [semesters, term, semester]);

  const filtered = useMemo(
    () => courses.filter((c) => c.academic_year === year && c.semester_name === semester),
    [courses, year, semester],
  );

  /* Credit-hour weighted GPA over graded courses only (ungraded never counted as zero). */
  const metrics = useMemo(() => {
    const totalCredits = filtered.reduce((sum, c) => sum + (Number(c.credit_hours) || 0), 0);
    const graded = filtered.filter((c) => c.percent != null && c.grade_point != null && Number(c.credit_hours) > 0);
    const gradedCredits = graded.reduce((sum, c) => sum + Number(c.credit_hours), 0);
    const qualityPoints = graded.reduce((sum, c) => sum + Number(c.grade_point) * Number(c.credit_hours), 0);
    const semesterGpa = gradedCredits > 0 ? qualityPoints / gradedCredits : null;
    return {
      totalCredits,
      gradedCredits,
      qualityPoints,
      semesterGpa,
      gradedCount: graded.length,
      pendingCount: filtered.length - graded.length,
    };
  }, [filtered]);

  const cumulativeGpa = home?.gpa?.cumulative ?? null;
  const maxGpa = Number(grading?.max_gpa ?? home?.settings?.max_gpa ?? 4);

  const student = home?.student;
  const traineeName = student?.full_name ?? studentName;
  const traineeId = student?.student_number ?? "—";
  const department = student?.department ?? student?.program ?? "—";
  const level = student?.year_label ?? student?.qualification_level ?? "—";
  const status = student?.status ? student.status.replace(/_/g, " ") : "Active";

  const handlePrint = () => window.print();

  if (loading) return <SkeletonLoader />;
  if (error) {
    return (
      <div className="sgr">
        <div className="sgr-empty">
          <strong>Live data unavailable:</strong> {error}
        </div>
      </div>
    );
  }

  return (
    <div className="sgr">
      {/* 1. Header */}
      <header className="sgr-header">
        <div>
          <div className="sgr-eyebrow">
            <span>Academic Records Office</span>
            <span className="dot">•</span>
            <span>Official Grade Audit</span>
          </div>
          <h1 className="sgr-title">Grade Report</h1>
          <p className="sgr-desc">
            Official academic results, credit hours, and TVET competence evaluation records for
            National CoC accreditation.
          </p>
        </div>

        <div className="sgr-header-row">
          <div className="sgr-selects">
            <div className="sgr-select-wrap">
              <select
                className="sgr-select"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                aria-label="Academic year"
              >
                {years.length === 0 ? <option value="">No academic year</option> : null}
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <span className="sgr-select-chevron" aria-hidden="true">
                <ChevronDown size={16} />
              </span>
            </div>

            <div className="sgr-select-wrap">
              <select
                className="sgr-select"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                aria-label="Semester"
              >
                {semesters.length === 0 ? <option value="">No semester</option> : null}
                {semesters.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <span className="sgr-select-chevron" aria-hidden="true">
                <ChevronDown size={16} />
              </span>
            </div>
          </div>

          <div className="sgr-actions">
            <button type="button" className="sgr-btn sgr-btn--ghost" onClick={handlePrint}>
              <Printer size={18} aria-hidden="true" />
              Print Grade Slip
            </button>
            <button
              type="button"
              className="sgr-btn sgr-btn--primary"
              disabled
              title="PDF export is not available in this version"
            >
              <Download size={18} aria-hidden="true" />
              Download Transcript (PDF)
            </button>
          </div>
        </div>
      </header>

      {/* Trainee context */}
      <section className="sgr-context" aria-label="Trainee record">
        <div className="sgr-context-grid">
          <div className="sgr-context-item">
            <div className="sgr-context-label">Trainee Name</div>
            <div className="sgr-context-value">{traineeName}</div>
          </div>
          <div className="sgr-context-item">
            <div className="sgr-context-label">Trainee ID</div>
            <div className="sgr-context-value sgr-context-value--secondary">{traineeId}</div>
          </div>
          <div className="sgr-context-item">
            <div className="sgr-context-label">Department</div>
            <div className="sgr-context-value">{department}</div>
          </div>
          <div className="sgr-context-item">
            <div className="sgr-context-label">Qualification Level</div>
            <div className="sgr-context-value">{level}</div>
          </div>
          <div className="sgr-context-item">
            <div className="sgr-context-label">Status</div>
            <div className="sgr-context-value">
              <span className="sgr-status">
                <span className="sgr-status-dot" aria-hidden="true" />
                {status}
              </span>
            </div>
          </div>
          <div className="sgr-context-item">
            <div className="sgr-context-label">Grading Scale</div>
            <div className="sgr-context-value">{grading?.scale_name ?? "—"}</div>
          </div>
        </div>
      </section>

      {/* 2. Summary cards */}
      <section className="sgr-metrics" aria-label="Summary">
        <div className="sgr-metric">
          <div className="sgr-metric-top">
            <span className="sgr-metric-label">Total Credit Hours</span>
            <span className="sgr-metric-icon" aria-hidden="true">
              <Layers size={20} />
            </span>
          </div>
          <div className="sgr-metric-value-wrap">
            <span className="sgr-metric-value">{metrics.totalCredits.toFixed(1)}</span>
            <span className="sgr-metric-unit">Cr</span>
          </div>
          <div className="sgr-metric-sub">
            {metrics.gradedCredits.toFixed(1)} of {metrics.totalCredits.toFixed(1)} graded semester Cr
          </div>
        </div>

        <div className="sgr-metric">
          <div className="sgr-metric-top">
            <span className="sgr-metric-label">Total Courses</span>
            <span className="sgr-metric-icon" aria-hidden="true">
              <BookOpen size={20} />
            </span>
          </div>
          <div className="sgr-metric-value-wrap">
            <span className="sgr-metric-value">{filtered.length}</span>
            <span className="sgr-metric-unit">Modules</span>
          </div>
          <div className="sgr-metric-sub">
            {metrics.gradedCount} Published
            {metrics.pendingCount > 0 ? ` • ${metrics.pendingCount} Pending` : ""}
          </div>
        </div>

        <div className="sgr-metric sgr-metric--accent">
          <div className="sgr-metric-top">
            <span className="sgr-metric-label">Semester GPA</span>
            <span className="sgr-metric-icon" aria-hidden="true">
              <GraduationCap size={20} />
            </span>
          </div>
          <div className="sgr-metric-value-wrap">
            <span className="sgr-metric-value sgr-metric-value--secondary">
              {metrics.semesterGpa != null ? metrics.semesterGpa.toFixed(2) : "—"}
            </span>
            <span className="sgr-metric-max">/ {maxGpa.toFixed(2)}</span>
          </div>
          <div className="sgr-metric-sub">
            {metrics.qualityPoints.toFixed(1)} Quality Pts / {metrics.gradedCredits.toFixed(1)} Cr
          </div>
        </div>

        <div className="sgr-metric">
          <div className="sgr-metric-top">
            <span className="sgr-metric-label">Cumulative GPA</span>
            <span className="sgr-metric-icon" aria-hidden="true">
              <Award size={20} />
            </span>
          </div>
          <div className="sgr-metric-value-wrap">
            <span className="sgr-metric-value">
              {cumulativeGpa != null ? cumulativeGpa.toFixed(2) : "—"}
            </span>
            <span className="sgr-metric-max">/ {maxGpa.toFixed(2)}</span>
          </div>
          <div className="sgr-metric-sub sgr-metric-sub--secondary">
            {cumulativeGpa != null ? "Across all graded terms" : "Cumulative GPA unavailable"}
          </div>
        </div>
      </section>

      {/* Scale note (from institution config, not invented) */}
      <div className="sgr-scale-note">
        <span className="sgr-scale-icon" aria-hidden="true">
          <Info size={18} />
        </span>
        <span>
          <strong>{grading?.scale_name ?? "Institutional Grading Scale"}:</strong>{" "}
          Grade points and letter grades are assigned by the college&apos;s grading configuration
          (max GPA {maxGpa.toFixed(2)}). GPA is credit-hour weighted: Σ(credit hours × grade point) ÷
          Σ(credit hours). Unpublished results are excluded, never treated as zero.
        </span>
      </div>

      {/* 3. Gradebook table */}
      <section className="sgr-table-card" aria-label="Academic gradebook results">
        <div className="sgr-table-head">
          <div className="sgr-table-head-left">
            <span className="sgr-table-head-icon" aria-hidden="true">
              <ListOrdered size={18} />
            </span>
            <h2 className="sgr-table-title">Academic Gradebook Results</h2>
          </div>
          <span className="sgr-table-hint">Click a course row to inspect its assessment dossier</span>
        </div>

        {filtered.length === 0 ? (
          <p className="sgr-empty">No courses with results for this semester.</p>
        ) : (
          <div className="sgr-table-scroll">
            <table className="sgr-table">
              <thead>
                <tr>
                  <th scope="col">Course Code</th>
                  <th scope="col">Course Name</th>
                  <th scope="col" className="num">Credit Hours</th>
                  <th scope="col" className="num">Final Mark</th>
                  <th scope="col" className="center">Letter Grade</th>
                  <th scope="col" className="num">Grade Point</th>
                  <th scope="col" className="num">GPA Contribution</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((course) => {
                  const graded = course.percent != null && course.grade_point != null;
                  const qp = courseQualityPoints(course);
                  return (
                    <tr
                      key={course.offering_id}
                      className={graded ? "" : "sgr-row--pending"}
                      tabIndex={0}
                      role="button"
                      aria-label={`View details for ${course.course_code} ${course.course_title}`}
                      onClick={() => setSelected(course)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelected(course);
                        }
                      }}
                    >
                      <td className="code">{course.course_code}</td>
                      <td>
                        <div className="sgr-course-name">{course.course_title}</div>
                        <span className={`sgr-course-sub ${graded ? "" : "sgr-course-sub--muted"}`}>
                          {graded
                            ? course.is_pass
                              ? "CoC Competent"
                              : "Below competence benchmark"
                            : "Pending final audit"}
                        </span>
                      </td>
                      <td className="num">{course.credit_hours.toFixed(1)}</td>
                      <td className="final">{graded ? formatPercent(course.percent) : "—"}</td>
                      <td className="center">
                        {graded ? (
                          <span className={`sgr-grade-badge ${markTone(course.percent)}`}>
                            {course.letter_grade ?? "—"}
                          </span>
                        ) : (
                          <span className="sgr-pending-chip">Pending</span>
                        )}
                      </td>
                      <td className="num">{course.grade_point != null ? course.grade_point.toFixed(2) : "—"}</td>
                      <td className="num">{qp != null ? qp.toFixed(2) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2} className="sgr-tfoot-label">
                    Semester Totals &amp; Weighted GPA Calculation
                  </td>
                  <td className="num">{metrics.totalCredits.toFixed(1)} Cr</td>
                  <td className="num sgr-tfoot-muted">{metrics.gradedCredits.toFixed(1)} Graded</td>
                  <td className="center sgr-tfoot-gpa">
                    {metrics.semesterGpa != null ? `${metrics.semesterGpa.toFixed(2)} GPA` : "—"}
                  </td>
                  <td className="num">—</td>
                  <td className="num">{metrics.qualityPoints.toFixed(1)} Pts</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {selected ? <CourseModal course={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}