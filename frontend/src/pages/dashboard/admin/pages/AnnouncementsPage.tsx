import React, { useEffect, useState } from "react";
import { apiRequest } from "../../../../services/api";
import AdminDataTable, { Column } from "../components/AdminDataTable";
import AdminCrudModal, { CrudField, CrudSection } from "../components/AdminCrudModal";
import ConfirmDialog from "../components/ConfirmDialog";
import StatusBadge from "../components/StatusBadge";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import { AdminLookups } from "../adminUtils";

type Tab = "announcements" | "news" | "events" | "resources";

export default function AnnouncementsPage({ data: _data, loading: parentLoading }: { data?: any; loading?: boolean }) {
  const [tab, setTab] = useState<Tab>("announcements");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [newsArticles, setNewsArticles] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [lookups, setLookups] = useState<AdminLookups | null>(null);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalSubmit, setModalSubmit] = useState("Save");
  const [modalSections, setModalSections] = useState<CrudSection[]>([]);
  const [modalHandler, setModalHandler] = useState<(v: Record<string, string>) => Promise<void>>(async () => {});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toDelete, setToDelete] = useState<{ endpoint: string; id: any; label: string } | null>(null);

  const loadLookups = async () => {
    try {
      const l = await apiRequest<AdminLookups>("/dashboard/admin/lookups");
      setLookups(l);
    } catch (e) {
    }
  };

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [aRes, nRes, eRes, rRes] = await Promise.all([
        apiRequest<{ announcements: any[] }>("/dashboard/admin/announcements"),
        apiRequest<{ newsArticles: any[] }>("/dashboard/admin/news-articles"),
        apiRequest<{ events: any[] }>("/dashboard/admin/events"),
        apiRequest<{ resources: any[] }>("/dashboard/admin/resources"),
      ]);
      setAnnouncements(aRes.announcements || []);
      setNewsArticles(nRes.newsArticles || []);
      setEvents(eRes.events || []);
      setResources(rRes.resources || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load announcements and public notices.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLookups();
    loadAll();
  }, []);

  // 1. Announcements CRUD
  const openAddAnnouncement = () => {
    const deptOptions = (lookups?.departments || []).map((d) => ({ value: d.department_id, label: `${d.name} (${d.code})` }));
    const cgOptions = (lookups?.classGroups || []).map((cg) => ({ value: cg.class_group_id, label: `${cg.group_name} (${cg.section_code})` }));

    setModalTitle("Post Official Announcement");
    setModalSubmit("Publish Announcement");
    setModalSections([
      {
        title: "Announcement Header & Scope",
        fields: [
          { name: "title", label: "Announcement Title", placeholder: "e.g. Workshop schedule revision for Semester 1", required: true, colSpan: 2 },
          {
            name: "audience",
            label: "Target Audience",
            type: "select",
            options: [
              { value: "everyone", label: "Everyone (Public & Campus)" },
              { value: "students", label: "Students Only" },
              { value: "teachers", label: "Faculty / Teachers Only" },
              { value: "staff", label: "Administrative Staff" },
            ],
            defaultValue: "everyone",
            required: true,
          },
          {
            name: "status",
            label: "Publication Status",
            type: "select",
            options: [
              { value: "draft", label: "Draft" },
              { value: "published", label: "Published (Live)" },
              { value: "archived", label: "Archived" },
            ],
            defaultValue: "published",
            required: true,
          },
          { name: "department_id", label: "Target Department (Optional filter)", type: "select", options: deptOptions },
          { name: "class_group_id", label: "Target Class Cohort (Optional filter)", type: "select", options: cgOptions },
          { name: "published_at", label: "Published Date", type: "datetime-local", defaultValue: new Date().toISOString().slice(0, 16) },
          { name: "expires_at", label: "Expiration Date", type: "datetime-local" },
          { name: "body", label: "Announcement Body Text", type: "textarea", required: true, colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/announcements", {
        method: "POST",
        body: JSON.stringify({
          title: v.title,
          body: v.body,
          audience: v.audience,
          status: v.status,
          published_at: v.published_at || null,
          expires_at: v.expires_at || null,
          department_id: v.department_id ? Number(v.department_id) : null,
          class_group_id: v.class_group_id ? Number(v.class_group_id) : null,
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  const openEditAnnouncement = (a: any) => {
    const deptOptions = (lookups?.departments || []).map((d) => ({ value: d.department_id, label: `${d.name} (${d.code})` }));
    const cgOptions = (lookups?.classGroups || []).map((cg) => ({ value: cg.class_group_id, label: `${cg.group_name} (${cg.section_code})` }));

    setModalTitle(`Edit Announcement: ${a.title}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "Announcement Details",
        fields: [
          { name: "title", label: "Title", defaultValue: a.title, required: true, colSpan: 2 },
          {
            name: "audience",
            label: "Target Audience",
            type: "select",
            options: [
              { value: "everyone", label: "Everyone" },
              { value: "students", label: "Students" },
              { value: "teachers", label: "Teachers" },
              { value: "staff", label: "Staff" },
            ],
            defaultValue: a.audience,
            required: true,
          },
          {
            name: "status",
            label: "Status",
            type: "select",
            options: [
              { value: "draft", label: "Draft" },
              { value: "published", label: "Published" },
              { value: "archived", label: "Archived" },
            ],
            defaultValue: a.status,
            required: true,
          },
          { name: "department_id", label: "Department", type: "select", options: deptOptions, defaultValue: a.department_id ?? "" },
          { name: "class_group_id", label: "Class Cohort", type: "select", options: cgOptions, defaultValue: a.class_group_id ?? "" },
          { name: "published_at", label: "Published Date", type: "datetime-local", defaultValue: a.published_at ? a.published_at.slice(0, 16) : "" },
          { name: "expires_at", label: "Expiration Date", type: "datetime-local", defaultValue: a.expires_at ? a.expires_at.slice(0, 16) : "" },
          { name: "body", label: "Body Text", type: "textarea", defaultValue: a.body, required: true, colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest(`/dashboard/admin/announcements/${a.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: v.title,
          body: v.body,
          audience: v.audience,
          status: v.status,
          published_at: v.published_at || null,
          expires_at: v.expires_at || null,
          department_id: v.department_id ? Number(v.department_id) : null,
          class_group_id: v.class_group_id ? Number(v.class_group_id) : null,
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  // 2. News Articles CRUD
  const openAddNews = () => {
    setModalTitle("Author Campus News Article");
    setModalSubmit("Publish Article");
    setModalSections([
      {
        title: "News Article Details",
        fields: [
          { name: "title", label: "Article Title", placeholder: "e.g. College Launches Modern CNC Machinery Workshop", required: true, colSpan: 2 },
          { name: "slug", label: "URL Slug", placeholder: "e.g. college-launches-modern-cnc-workshop (auto-generated if empty)" },
          {
            name: "status",
            label: "Publication Status",
            type: "select",
            options: [
              { value: "draft", label: "Draft" },
              { value: "published", label: "Published" },
              { value: "archived", label: "Archived" },
            ],
            defaultValue: "published",
            required: true,
          },
          { name: "image_url", label: "Featured Image URL", placeholder: "https://...", colSpan: 2 },
          { name: "summary", label: "Article Summary / Lead Paragraph", type: "textarea", colSpan: 2 },
          { name: "body", label: "Full Article Content", type: "textarea", required: true, colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/news-articles", {
        method: "POST",
        body: JSON.stringify({
          title: v.title,
          slug: v.slug || undefined,
          summary: v.summary || null,
          body: v.body,
          image_url: v.image_url || null,
          status: v.status || "published",
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  const openEditNews = (na: any) => {
    setModalTitle(`Edit News Article: ${na.title}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "News Article Details",
        fields: [
          { name: "title", label: "Title", defaultValue: na.title, required: true, colSpan: 2 },
          { name: "slug", label: "Slug", defaultValue: na.slug, required: true },
          {
            name: "status",
            label: "Status",
            type: "select",
            options: [
              { value: "draft", label: "Draft" },
              { value: "published", label: "Published" },
              { value: "archived", label: "Archived" },
            ],
            defaultValue: na.status,
            required: true,
          },
          { name: "image_url", label: "Featured Image URL", defaultValue: na.image_url || "", colSpan: 2 },
          { name: "summary", label: "Summary", type: "textarea", defaultValue: na.summary || "", colSpan: 2 },
          { name: "body", label: "Article Content", type: "textarea", defaultValue: na.body, required: true, colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest(`/dashboard/admin/news-articles/${na.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: v.title,
          slug: v.slug,
          summary: v.summary || null,
          body: v.body,
          image_url: v.image_url || null,
          status: v.status,
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  // 3. Events CRUD
  const openAddEvent = () => {
    setModalTitle("Post Campus Event");
    setModalSubmit("Publish Event");
    setModalSections([
      {
        title: "Campus Event Details",
        fields: [
          { name: "title", label: "Event Title", placeholder: "e.g. Annual Technical Skills Exhibition & Job Fair", required: true, colSpan: 2 },
          { name: "location", label: "Event Location / Hall", placeholder: "e.g. Saint Anthony's Sports Complex & Workshop 3" },
          {
            name: "status",
            label: "Status",
            type: "select",
            options: [
              { value: "draft", label: "Draft" },
              { value: "published", label: "Published" },
              { value: "cancelled", label: "Cancelled" },
            ],
            defaultValue: "published",
            required: true,
          },
          { name: "starts_at", label: "Starts At", type: "datetime-local", required: true },
          { name: "ends_at", label: "Ends At", type: "datetime-local" },
          { name: "image_url", label: "Event Poster / Banner URL", placeholder: "https://...", colSpan: 2 },
          { name: "summary", label: "Event Summary", type: "textarea", colSpan: 2 },
          { name: "body", label: "Detailed Event Program / Description", type: "textarea", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/events", {
        method: "POST",
        body: JSON.stringify({
          title: v.title,
          location: v.location || null,
          starts_at: v.starts_at,
          ends_at: v.ends_at || null,
          image_url: v.image_url || null,
          status: v.status || "published",
          summary: v.summary || null,
          body: v.body || null,
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  const openEditEvent = (ev: any) => {
    setModalTitle(`Edit Event: ${ev.title}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "Campus Event Details",
        fields: [
          { name: "title", label: "Title", defaultValue: ev.title, required: true, colSpan: 2 },
          { name: "location", label: "Location", defaultValue: ev.location || "" },
          {
            name: "status",
            label: "Status",
            type: "select",
            options: [
              { value: "draft", label: "Draft" },
              { value: "published", label: "Published" },
              { value: "cancelled", label: "Cancelled" },
            ],
            defaultValue: ev.status,
            required: true,
          },
          { name: "starts_at", label: "Starts At", type: "datetime-local", defaultValue: ev.starts_at ? ev.starts_at.slice(0, 16) : "", required: true },
          { name: "ends_at", label: "Ends At", type: "datetime-local", defaultValue: ev.ends_at ? ev.ends_at.slice(0, 16) : "" },
          { name: "image_url", label: "Poster URL", defaultValue: ev.image_url || "", colSpan: 2 },
          { name: "summary", label: "Summary", type: "textarea", defaultValue: ev.summary || "", colSpan: 2 },
          { name: "body", label: "Details", type: "textarea", defaultValue: ev.body || "", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest(`/dashboard/admin/events/${ev.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: v.title,
          location: v.location || null,
          starts_at: v.starts_at,
          ends_at: v.ends_at || null,
          image_url: v.image_url || null,
          status: v.status,
          summary: v.summary || null,
          body: v.body || null,
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  // 4. Resources CRUD
  const openAddResource = () => {
    setModalTitle("Upload Campus Resource / Policy");
    setModalSubmit("Save Resource");
    setModalSections([
      {
        title: "Resource Details",
        fields: [
          { name: "title", label: "Resource Title", placeholder: "e.g. Student Code of Conduct & Workshop Safety Handbook", required: true, colSpan: 2 },
          {
            name: "category",
            label: "Category",
            type: "select",
            options: [
              { value: "policy", label: "Institutional Policy" },
              { value: "form", label: "Administrative Form" },
              { value: "learning_material", label: "Learning Material / Curriculum" },
              { value: "student_guide", label: "Student Handbook / Guide" },
              { value: "calendar", label: "Academic Calendar" },
              { value: "other", label: "Other" },
            ],
            defaultValue: "policy",
            required: true,
          },
          {
            name: "audience",
            label: "Audience Access",
            type: "select",
            options: [
              { value: "public", label: "Public" },
              { value: "students", label: "Students Only" },
              { value: "teachers", label: "Teachers Only" },
              { value: "staff", label: "Staff" },
            ],
            defaultValue: "public",
            required: true,
          },
          { name: "file_url", label: "File Download URL / Cloud Link", placeholder: "https://...", required: true, colSpan: 2 },
          { name: "published", label: "Active & Published for Download", type: "checkbox", defaultValue: true },
          { name: "description", label: "Resource Summary", type: "textarea", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/resources", {
        method: "POST",
        body: JSON.stringify({
          title: v.title,
          category: v.category,
          audience: v.audience,
          file_url: v.file_url,
          published: v.published === "1",
          description: v.description || null,
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  const openEditResource = (r: any) => {
    setModalTitle(`Edit Resource: ${r.title}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "Resource Details",
        fields: [
          { name: "title", label: "Title", defaultValue: r.title, required: true, colSpan: 2 },
          {
            name: "category",
            label: "Category",
            type: "select",
            options: [
              { value: "policy", label: "Policy" },
              { value: "form", label: "Form" },
              { value: "learning_material", label: "Learning Material" },
              { value: "student_guide", label: "Student Guide" },
              { value: "calendar", label: "Calendar" },
              { value: "other", label: "Other" },
            ],
            defaultValue: r.category,
            required: true,
          },
          {
            name: "audience",
            label: "Audience",
            type: "select",
            options: [
              { value: "public", label: "Public" },
              { value: "students", label: "Students" },
              { value: "teachers", label: "Teachers" },
              { value: "staff", label: "Staff" },
            ],
            defaultValue: r.audience,
            required: true,
          },
          { name: "file_url", label: "File URL", defaultValue: r.file_url || "", required: true, colSpan: 2 },
          { name: "published", label: "Published", type: "checkbox", defaultValue: Boolean(r.published) },
          { name: "description", label: "Description", type: "textarea", defaultValue: r.description || "", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest(`/dashboard/admin/resources/${r.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: v.title,
          category: v.category,
          audience: v.audience,
          file_url: v.file_url,
          published: v.published === "1",
          description: v.description || null,
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  // Delete confirm
  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    await apiRequest(`${toDelete.endpoint}/${toDelete.id}`, { method: "DELETE" });
    setConfirmOpen(false);
    setToDelete(null);
    await loadAll();
  };

  if (loading && announcements.length === 0) return <LoadingState message="Loading notices & media…" />;
  if (error) return <ErrorState message={error} onRetry={loadAll} />;

  // Columns
  const announcementColumns: Column<any>[] = [
    { key: "title", label: "Notice Title", sortable: true, render: (r) => <strong>{r.title}</strong> },
    { key: "audience", label: "Audience", render: (r) => <span className="sa-badge info">{r.audience}</span> },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <StatusBadge
          label={r.status}
          tone={r.status === "published" ? "success" : r.status === "draft" ? "warning" : "neutral"}
        />
      ),
    },
    { key: "published_at", label: "Published", render: (r) => r.published_at ? new Date(r.published_at).toLocaleDateString() : "—" },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditAnnouncement(r)}>Edit</button>
          <button
            type="button"
            className="sa-button sa-button-outline"
            style={{ color: "var(--ds-bad)" }}
            onClick={() => {
              setToDelete({ endpoint: "/dashboard/admin/announcements", id: r.id, label: r.title });
              setConfirmOpen(true);
            }}
          >
            Delete
          </button>
        </span>
      ),
    },
  ];

  const newsColumns: Column<any>[] = [
    { key: "title", label: "Article Title", sortable: true, render: (r) => <strong>{r.title}</strong> },
    { key: "author_username", label: "Author", render: (r) => r.author_username || "Admin" },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge label={r.status} tone={r.status === "published" ? "success" : "neutral"} />,
    },
    { key: "published_at", label: "Date", render: (r) => r.published_at ? new Date(r.published_at).toLocaleDateString() : "Draft" },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditNews(r)}>Edit</button>
          <button
            type="button"
            className="sa-button sa-button-outline"
            style={{ color: "var(--ds-bad)" }}
            onClick={() => {
              setToDelete({ endpoint: "/dashboard/admin/news-articles", id: r.id, label: r.title });
              setConfirmOpen(true);
            }}
          >
            Delete
          </button>
        </span>
      ),
    },
  ];

  const eventColumns: Column<any>[] = [
    { key: "title", label: "Event Title", sortable: true, render: (r) => <strong>{r.title}</strong> },
    { key: "location", label: "Location", render: (r) => r.location || "Campus" },
    { key: "starts_at", label: "Starts At", render: (r) => new Date(r.starts_at).toLocaleString() },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge label={r.status} tone={r.status === "published" ? "success" : "warning"} />,
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditEvent(r)}>Edit</button>
          <button
            type="button"
            className="sa-button sa-button-outline"
            style={{ color: "var(--ds-bad)" }}
            onClick={() => {
              setToDelete({ endpoint: "/dashboard/admin/events", id: r.id, label: r.title });
              setConfirmOpen(true);
            }}
          >
            Delete
          </button>
        </span>
      ),
    },
  ];

  const resourceColumns: Column<any>[] = [
    { key: "title", label: "Document Title", sortable: true, render: (r) => <strong>{r.title}</strong> },
    { key: "category", label: "Category", render: (r) => <span className="sa-badge info">{r.category}</span> },
    { key: "audience", label: "Audience Access" },
    {
      key: "published",
      label: "Download Status",
      render: (r) => <StatusBadge label={r.published ? "Available" : "Hidden"} tone={r.published ? "success" : "neutral"} />,
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditResource(r)}>Edit</button>
          <button
            type="button"
            className="sa-button sa-button-outline"
            style={{ color: "var(--ds-bad)" }}
            onClick={() => {
              setToDelete({ endpoint: "/dashboard/admin/resources", id: r.id, label: r.title });
              setConfirmOpen(true);
            }}
          >
            Delete
          </button>
        </span>
      ),
    },
  ];

  return (
    <div className="sa-st-report">
      <div className="sa-panel">
        <div className="sa-panel-heading">
          <div>
            <h3>Announcements, News, Events & Public Resources</h3>
            <p>Publish campus notices, press articles, institutional event schedules, and downloadable resource files.</p>
          </div>
          <div className="sa-inline-actions">
            {tab === "announcements" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddAnnouncement}>＋ Add Announcement</button>
            )}
            {tab === "news" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddNews}>＋ Add News Article</button>
            )}
            {tab === "events" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddEvent}>＋ Post Campus Event</button>
            )}
            {tab === "resources" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddResource}>＋ Upload Resource</button>
            )}
          </div>
        </div>

        <div className="sa-inline-actions" style={{ marginTop: 8 }}>
          <button type="button" className={`sa-button ${tab === "announcements" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("announcements")}>
            Announcements ({announcements.length})
          </button>
          <button type="button" className={`sa-button ${tab === "news" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("news")}>
            News Articles ({newsArticles.length})
          </button>
          <button type="button" className={`sa-button ${tab === "events" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("events")}>
            Campus Events ({events.length})
          </button>
          <button type="button" className={`sa-button ${tab === "resources" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("resources")}>
            Downloadable Resources ({resources.length})
          </button>
        </div>
      </div>

      {tab === "announcements" && (
        <div className="sa-panel">
          <AdminDataTable rows={announcements} columns={announcementColumns} emptyLabel="No announcements posted." getRowId={(r) => r.id} />
        </div>
      )}

      {tab === "news" && (
        <div className="sa-panel">
          <AdminDataTable rows={newsArticles} columns={newsColumns} emptyLabel="No news articles authored." getRowId={(r) => r.id} />
        </div>
      )}

      {tab === "events" && (
        <div className="sa-panel">
          <AdminDataTable rows={events} columns={eventColumns} emptyLabel="No campus events scheduled." getRowId={(r) => r.id} />
        </div>
      )}

      {tab === "resources" && (
        <div className="sa-panel">
          <AdminDataTable rows={resources} columns={resourceColumns} emptyLabel="No downloadable resources registered." getRowId={(r) => r.id} />
        </div>
      )}

      {/* CRUD Modal */}
      {modalOpen && (
        <AdminCrudModal
          open={modalOpen}
          title={modalTitle}
          submitLabel={modalSubmit}
          sections={modalSections}
          size="wide"
          onClose={() => setModalOpen(false)}
          onSubmit={modalHandler}
        />
      )}

      {/* Confirm Dialog */}
      {confirmOpen && toDelete && (
        <ConfirmDialog
          open={confirmOpen}
          title="Confirm Deletion"
          message={`Are you sure you want to delete "${toDelete.label}"?`}
          confirmLabel="Delete Item"
          danger
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
