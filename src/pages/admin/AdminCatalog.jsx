import { useEffect, useRef, useState } from "react";
import { useToast } from "../../context/ToastContext";
import { daysLabel, formatPrice, linesToArray, slugify } from "../../utils/format";
import { SafeImage, ConfirmDialog, DataTable, Field, Modal, PageHeader } from "../../components/common/common";
import {
  createAdminDestination,
  createAdminTour,
  deleteAdminDestination,
  deleteAdminTour,
  getAdminCategories,
  getAdminDestination,
  getAdminDestinations,
  getAdminTour,
  getAdminTours,
  updateAdminDestination,
  updateAdminTour,
  uploadDestinationImage,
  uploadTourImage,
} from "../../services/api";
import Icon from "../../components/common/Icon";

const LOCAL_IMAGES = ["hunza", "skardu", "bali", "dubai", "switzerland", "istanbul", "murree", "maldives"].map((n) => `/images/${n}.jpg`);
const TOUR_IMAGE_TYPES = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function ImageField({ id, value, onChange }) {
  return (
    <>
      <input id={id} list={`${id}-list`} value={value} onChange={onChange} placeholder="/images/hunza.jpg or https://…" />
      <datalist id={`${id}-list`}>{LOCAL_IMAGES.map((i) => <option key={i} value={i} />)}</datalist>
    </>
  );
}

function TourImageUpload({ image, file, previewUrl, error, disabled, onSelect, onRemove }) {
  const inputRef = useRef(null);
  return (
    <div className="admin-image-upload">
      <SafeImage
        className="admin-image-preview"
        src={previewUrl || image}
        alt={file ? `Preview of ${file.name}` : "Current tour image"}
      />
      <div className="admin-image-controls">
        <input
          ref={inputRef}
          className="admin-image-file-input"
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          onChange={onSelect}
          disabled={disabled}
        />
        <button
          className="btn btn-ghost btn-sm"
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
        >
          {file || image ? "Replace Image" : "Select Image"}
        </button>
        {file && (
          <button className="btn btn-ghost btn-sm" type="button" onClick={onRemove} disabled={disabled}>
            Remove Selected Image
          </button>
        )}
        {file ? (
          <span className="muted small">{file.name}</span>
        ) : (
          <span className="muted small">{image ? "Existing image will be kept unless replaced." : "No image selected."}</span>
        )}
        <span className="muted small">JPEG, PNG or WebP; maximum 5 MB.</span>
        {error && <span className="form-msg error" role="alert">{error}</span>}
      </div>
    </div>
  );
}

/* ---------------- Tours ---------------- */
const blankTour = {
  title: "", slug: "", destinationId: "", shortDescription: "", description: "", image: "", galleryText: "",
  days: 3, price: "", category: "", itineraryText: "", inclusionsText: "", exclusionsText: "",
  capacity: 10, datesText: "", featured: false, active: true,
};

const tourToForm = (t) => ({
  ...blankTour, ...t,
  destinationId: t.destination?.slug || t.destinationId || "",
  galleryText: (t.gallery || []).join("\n"),
  itineraryText: (t.itinerary || []).map((i) => `${i.day} | ${i.title} | ${i.details}`).join("\n"),
  inclusionsText: (t.inclusions || []).join("\n"),
  exclusionsText: (t.exclusions || []).join("\n"),
  datesText: (t.availableDates || []).join("\n"),
});

const formToTour = (f) => ({
  ...f,
  gallery: linesToArray(f.galleryText),
  itinerary: linesToArray(f.itineraryText).map((line, i) => {
    const [day, title, ...rest] = line.split("|").map((s) => s.trim());
    return { day: day || `Day ${i + 1}`, title: title || "", details: rest.join(" | ") };
  }),
  inclusions: linesToArray(f.inclusionsText),
  exclusions: linesToArray(f.exclusionsText),
  availableDates: f.datesText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean),
});

export function AdminTours() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [destinationFilter, setDestinationFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sort, setSort] = useState("title");
  const [page, setPage] = useState(1);
  const [allTours, setAllTours] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [destinations, setDestinations] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState(null); // form object
  const [deleting, setDeleting] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState("");
  const [imageError, setImageError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deletingTour, setDeletingTour] = useState(false);

  const set = (k) => (e) => setEditing((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setLoadError("");
      getAdminTours({
        page,
        limit: 8,
        q: q.trim(),
        status,
        destination: destinationFilter || undefined,
        category: categoryFilter || undefined,
        sort,
      })
        .then((result) => {
          if (active) {
            if (page > result.pagination.totalPages && page > 1) {
              setPage(result.pagination.totalPages);
              return;
            }
            setAllTours(result.data);
            setPagination(result.pagination);
          }
        })
        .catch((requestError) => { if (active) setLoadError(requestError.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [q, status, destinationFilter, categoryFilter, sort, page, reload]);

  useEffect(() => {
    let active = true;
    Promise.all([
      getAdminCategories({ page: 1, limit: 100, status: "active", sort: "name" }),
      getAdminDestinations({ page: 1, limit: 100, status: "active", sort: "name" }),
    ])
      .then(([categoryResult, destinationResult]) => {
        if (active) {
          setCategories(categoryResult.data);
          setDestinations(destinationResult.data);
          setFilterError("");
        }
      })
      .catch((requestError) => { if (active) setFilterError(requestError.message); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (imagePreviewUrl) return () => URL.revokeObjectURL(imagePreviewUrl);
    return undefined;
  }, [imagePreviewUrl]);

  const selectImage = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setImageError("");
    if (!file) return;

    setSelectedImage(null);
    setImagePreviewUrl("");
    const extension = file.name.split(".").pop()?.toLowerCase();
    const expectedType = TOUR_IMAGE_TYPES[extension];
    if (!expectedType || (file.type && file.type !== expectedType)) {
      setImageError("Choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setImageError("Image file must not exceed 5 MB.");
      return;
    }
    setSelectedImage(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  };

  const startNewTour = () => {
    setError("");
    setImageError("");
    setSelectedImage(null);
    setImagePreviewUrl("");
    setEditing({
      ...blankTour,
      destinationId: destinations[0]?.slug || destinations[0]?.id || "",
      category: categories[0]?.name || "",
    });
  };

  const startEditTour = (tour) => {
    setError("");
    setImageError("");
    setSelectedImage(null);
    setImagePreviewUrl("");
    setEditing(tourToForm(tour));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      const payload = formToTour(editing);
      if (selectedImage) {
        setUploadingImage(true);
        const uploaded = await uploadTourImage(selectedImage);
        payload.image = uploaded.path;
        payload.gallery = [uploaded.path, ...payload.gallery.filter((image) => image !== uploaded.path)];
        setEditing((form) => ({
          ...form,
          image: uploaded.path,
          galleryText: payload.gallery.join("\n"),
        }));
        setSelectedImage(null);
        setImagePreviewUrl("");
      }

      if (editing.id) await updateAdminTour(editing.id, payload);
      else await createAdminTour(payload);
      setReload((value) => value + 1);
      toast.success(editing.id ? "Tour updated." : "Tour created.");
      setEditing(null);
      setSelectedImage(null);
      setImageError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
      setUploadingImage(false);
    }
  };
  const closeEditor = () => {
    if (saving) return;
    setEditing(null);
    setSelectedImage(null);
    setImagePreviewUrl("");
  };
  const openTour = async (tour) => {
    setViewing({ loading: true, title: tour.title });
    setViewLoading(true);
    try {
      setViewing(await getAdminTour(tour.id));
    } catch (requestError) {
      setViewing({ error: requestError.message, title: tour.title });
    } finally {
      setViewLoading(false);
    }
  };
  const remove = async () => {
    if (deletingTour) return;
    setDeletingTour(true);
    try {
      await deleteAdminTour(deleting.id);
      setAllTours((items) => items.filter((tour) => tour.id !== deleting.id));
      setPagination((current) => ({ ...current, total: Math.max(0, current.total - 1) }));
      setReload((value) => value + 1);
      toast.success("Tour deleted.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeletingTour(false);
      setDeleting(null);
    }
  };

  return (
    <>
      <PageHeader title="Manage Tours" subtitle={loading ? "Loading tours…" : `${pagination.total} tours`}>
        <button className="btn btn-primary" onClick={startNewTour} disabled={!destinations.length || !categories.length}>
          <Icon name="plus" size={16} /> Add tour
        </button>
      </PageHeader>
      <div className="filters">
        <div className="field filter-wide">
          <label htmlFor="at-q">Search</label>
          <input id="at-q" value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} placeholder="Search tours" />
        </div>
        <Field label="Status" htmlFor="at-status">
          <select id="at-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
        <Field label="Destination" htmlFor="at-destination">
          <select id="at-destination" value={destinationFilter} onChange={(event) => { setDestinationFilter(event.target.value); setPage(1); }}>
            <option value="">All destinations</option>
            {destinations.map((destination) => <option key={destination.id} value={destination.slug}>{destination.name}</option>)}
          </select>
        </Field>
        <Field label="Category" htmlFor="at-category">
          <select id="at-category" value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }}>
            <option value="">All categories</option>
            {categories.map((category) => <option key={category.id} value={category.slug}>{category.name}</option>)}
          </select>
        </Field>
        <Field label="Sort by" htmlFor="at-sort">
          <select id="at-sort" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
            <option value="title">Title</option>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </Field>
      </div>
      {filterError && <p className="form-msg error" role="alert">{filterError}</p>}
      {loading && <p className="muted" role="status">Loading tours…</p>}
      {loadError && <p className="form-msg error" role="alert">{loadError} <button className="btn btn-ghost btn-sm" onClick={() => setReload((value) => value + 1)}>Retry</button></p>}
      {!loading && !loadError && <DataTable rows={allTours} pager={{
        page: pagination.page || page,
        totalPages: pagination.totalPages || 1,
        setPage,
      }} empty="No tours found." columns={[
        { label: "Image", render: (t) => <SafeImage src={t.image} alt={t.title} style={{ width: 56, height: 42, objectFit: "cover", borderRadius: 6 }} /> },
        { label: "Tour", render: (t) => <><strong>{t.title}</strong><div className="muted small">{t.location}</div></> },
        { label: "Category", render: (t) => t.category },
        { label: "Duration", render: (t) => daysLabel(t.days) },
        { label: "Price", render: (t) => formatPrice(t.price) },
        { label: "Seats", render: (t) => t.capacity },
        { label: "Status", render: (t) => <>{t.active ? <span className="badge badge-confirmed">Active</span> : <span className="badge badge-cancelled">Inactive</span>}{t.featured && <span className="badge badge-pending">Featured</span>}</> },
        { label: "Actions", render: (t) => (
          <div className="row-actions">
            <button className="icon-btn" aria-label={`View ${t.title}`} onClick={() => openTour(t)}><Icon name="eye" /></button>
            <button className="icon-btn" aria-label={`Edit ${t.title}`} onClick={() => startEditTour(t)}><Icon name="edit" /></button>
            <button className="icon-btn danger" aria-label={`Delete ${t.title}`} onClick={() => setDeleting(t)}><Icon name="trash" /></button>
          </div>) },
      ]} />}

      {editing && (
        <Modal wide title={editing.id ? "Edit tour" : "Add tour"} onClose={closeEditor}>
          <form onSubmit={submit} noValidate className="admin-form">
            <div className="form-grid">
              <Field label="Title" htmlFor="t-title"><input id="t-title" value={editing.title} onChange={(e) => setEditing((f) => ({ ...f, title: e.target.value, slug: f.id ? f.slug : slugify(e.target.value) }))} /></Field>
              <Field label="Slug" htmlFor="t-slug"><input id="t-slug" value={editing.slug} onChange={set("slug")} /></Field>
              <Field label="Destination" htmlFor="t-dest"><select id="t-dest" value={editing.destinationId} onChange={set("destinationId")}>
                {destinations.map((d) => <option key={d.id} value={d.slug || d.id}>{d.name}</option>)}</select></Field>
              <Field label="Category" htmlFor="t-cat">
                <select id="t-cat" value={editing.category} onChange={set("category")} required>
                  <option value="">Choose category</option>
                  {categories.map((category) => <option key={category.id}>{category.name}</option>)}
                </select>
                {filterError && <small className="field-error" role="alert">{filterError}</small>}
              </Field>
              <Field label="Price per person (Rs.)" htmlFor="t-price"><input id="t-price" type="number" min="1" value={editing.price} onChange={set("price")} /></Field>
              <Field label="Duration (days)" htmlFor="t-days"><input id="t-days" type="number" min="1" max="60" value={editing.days} onChange={set("days")} /></Field>
              <Field label="Seats per departure" htmlFor="t-cap"><input id="t-cap" type="number" min="1" value={editing.capacity} onChange={set("capacity")} /></Field>
              <Field label="Main image">
                <TourImageUpload
                  image={editing.image}
                  file={selectedImage}
                  previewUrl={imagePreviewUrl}
                  error={imageError}
                  disabled={saving}
                  onSelect={selectImage}
                  onRemove={() => { setSelectedImage(null); setImagePreviewUrl(""); setImageError(""); }}
                />
              </Field>
            </div>
            <Field label="Short description" htmlFor="t-short"><input id="t-short" value={editing.shortDescription} onChange={set("shortDescription")} /></Field>
            <Field label="Full description" htmlFor="t-desc"><textarea id="t-desc" rows="4" value={editing.description} onChange={set("description")} /></Field>
            <Field label="Gallery images" htmlFor="t-gal" hint="Use approved /images/... or /uploads/tours/... paths, one per line"><textarea id="t-gal" rows="3" value={editing.galleryText} onChange={set("galleryText")} /></Field>
            <Field label="Itinerary" htmlFor="t-it" hint="One line per step: Day 1 | Title | Details"><textarea id="t-it" rows="4" value={editing.itineraryText} onChange={set("itineraryText")} /></Field>
            <div className="form-grid">
              <Field label="Included" htmlFor="t-inc" hint="One item per line"><textarea id="t-inc" rows="4" value={editing.inclusionsText} onChange={set("inclusionsText")} /></Field>
              <Field label="Not included" htmlFor="t-exc" hint="One item per line"><textarea id="t-exc" rows="4" value={editing.exclusionsText} onChange={set("exclusionsText")} /></Field>
            </div>
            <Field label="Available departure dates" htmlFor="t-dates" hint="YYYY-MM-DD, one per line or comma-separated"><textarea id="t-dates" rows="3" value={editing.datesText} onChange={set("datesText")} /></Field>
            <div className="check-row">
              <label className="check"><input type="checkbox" checked={editing.featured} onChange={set("featured")} /> Featured on home page</label>
              <label className="check"><input type="checkbox" checked={editing.active} onChange={set("active")} /> Active (visible to visitors)</label>
            </div>
            {error && <p className="form-msg error" role="alert">{error}</p>}
            {saving && <p className="muted small" role="status">{uploadingImage ? "Uploading image…" : "Saving tour…"}</p>}
            <div className="form-actions"><button type="button" className="btn btn-ghost" onClick={closeEditor} disabled={saving}>Cancel</button><button className="btn btn-primary" disabled={saving}>{saving ? uploadingImage ? "Uploading image…" : "Saving…" : "Save tour"}</button></div>
          </form>
        </Modal>
      )}
      {viewing && (
        <Modal title={viewing.title} onClose={() => { if (!viewLoading) setViewing(null); }}>
          {viewLoading && <p className="muted" role="status">Loading tour details…</p>}
          {viewing.error && <p className="form-msg error" role="alert">{viewing.error}</p>}
          {!viewLoading && !viewing.error && (
            <div className="admin-form">
              <SafeImage src={viewing.image} alt={viewing.title} className="admin-image-preview" />
              <p><strong>Destination:</strong> {viewing.location}</p>
              <p><strong>Price:</strong> {formatPrice(viewing.price)} · {daysLabel(viewing.days)}</p>
              <p><strong>Status:</strong> {viewing.active ? "Active" : "Inactive"}{viewing.featured ? " · Featured" : ""}</p>
              <p>{viewing.description}</p>
            </div>
          )}
        </Modal>
      )}
      {deleting && <ConfirmDialog title="Delete tour?" message={`“${deleting.title}” can be deleted only when it has no bookings, reviews, or saved-tour references.`} onConfirm={remove} onCancel={() => { if (!deletingTour) setDeleting(null); }} />}
    </>
  );
}

/* ---------------- Destinations ---------------- */
const blankDest = {
  name: "", slug: "", country: "", description: "", image: "", galleryText: "",
  attractionsText: "", bestTime: "", active: true,
};

function destinationToForm(destination) {
  return {
    ...blankDest,
    ...destination,
    galleryText: (destination.gallery || []).join("\n"),
    attractionsText: (destination.attractions || []).join("\n"),
  };
}

function formToDestination(form) {
  return {
    name: form.name,
    slug: form.slug,
    country: form.country,
    description: form.description,
    image: form.image,
    gallery: linesToArray(form.galleryText),
    attractions: linesToArray(form.attractionsText),
    bestTime: form.bestTime,
    active: form.active,
  };
}

export function AdminDestinations() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("name");
  const [page, setPage] = useState(1);
  const [destinations, setDestinations] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingDestination, setDeletingDestination] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState("");
  const [imageError, setImageError] = useState("");

  const set = (key) => (event) => setEditing((form) => ({
    ...form,
    [key]: event.target.type === "checkbox" ? event.target.checked : event.target.value,
  }));

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setLoadError("");
      getAdminDestinations({ page, limit: 8, q: q.trim(), status, sort })
        .then((result) => {
          if (!active) return;
          if (page > result.pagination.totalPages && page > 1) {
            setPage(result.pagination.totalPages);
            return;
          }
          setDestinations(result.data);
          setPagination(result.pagination);
        })
        .catch((requestError) => { if (active) setLoadError(requestError.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [q, status, sort, page, reload]);

  useEffect(() => {
    if (imagePreviewUrl) return () => URL.revokeObjectURL(imagePreviewUrl);
    return undefined;
  }, [imagePreviewUrl]);

  const selectImage = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setImageError("");
    if (!file) return;
    setSelectedImage(null);
    setImagePreviewUrl("");
    const extension = file.name.split(".").pop()?.toLowerCase();
    const expectedType = TOUR_IMAGE_TYPES[extension];
    if (!expectedType || (file.type && file.type !== expectedType)) {
      setImageError("Choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setImageError("Image file must not exceed 5 MB.");
      return;
    }
    setSelectedImage(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  };

  const startNewDestination = () => {
    setError("");
    setImageError("");
    setSelectedImage(null);
    setImagePreviewUrl("");
    setEditing({ ...blankDest });
  };

  const startEditDestination = (destination) => {
    setError("");
    setImageError("");
    setSelectedImage(null);
    setImagePreviewUrl("");
    setEditing(destinationToForm(destination));
  };

  const openDestination = async (destination) => {
    setViewing({ title: destination.name, loading: true });
    setViewLoading(true);
    try {
      setViewing(await getAdminDestination(destination.id));
    } catch (requestError) {
      setViewing({ title: destination.name, error: requestError.message });
    } finally {
      setViewLoading(false);
    }
  };

  const closeEditor = () => {
    if (saving) return;
    setEditing(null);
    setSelectedImage(null);
    setImagePreviewUrl("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const payload = formToDestination(editing);
      if (selectedImage) {
        const uploaded = await uploadDestinationImage(selectedImage);
        payload.image = uploaded.path;
        payload.gallery = [uploaded.path, ...payload.gallery.filter((image) => image !== uploaded.path)];
      }
      if (editing.id) await updateAdminDestination(editing.id, payload);
      else await createAdminDestination(payload);
      setReload((value) => value + 1);
      toast.success(editing.id ? "Destination updated." : "Destination created.");
      setEditing(null);
      setSelectedImage(null);
      setImagePreviewUrl("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (deletingDestination) return;
    setDeletingDestination(true);
    try {
      await deleteAdminDestination(deleting.id);
      setReload((value) => value + 1);
      toast.success("Destination deleted.");
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setDeletingDestination(false);
      setDeleting(null);
    }
  };

  return (
    <>
      <PageHeader title="Manage Destinations" subtitle={loading ? "Loading destinations…" : `${pagination.total} destinations`}>
        <button className="btn btn-primary" onClick={startNewDestination}>
          <Icon name="plus" size={16} /> Add destination
        </button>
      </PageHeader>
      <div className="filters">
        <div className="field filter-wide">
          <label htmlFor="ad-q">Search</label>
          <input id="ad-q" value={q} onChange={(event) => { setQ(event.target.value); setPage(1); }} placeholder="Search destinations" />
        </div>
        <Field label="Status" htmlFor="ad-status">
          <select id="ad-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
        <Field label="Sort by" htmlFor="ad-sort">
          <select id="ad-sort" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
            <option value="name">Name</option>
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
        </Field>
      </div>
      {loading && <p className="muted" role="status">Loading destinations…</p>}
      {loadError && <p className="form-msg error" role="alert">{loadError} <button className="btn btn-ghost btn-sm" onClick={() => setReload((value) => value + 1)}>Retry</button></p>}
      {!loading && !loadError && <DataTable rows={destinations} pager={{
        page: pagination.page || page,
        totalPages: pagination.totalPages || 1,
        setPage,
      }} empty="No destinations found." columns={[
        { label: "Image", render: (destination) => <SafeImage src={destination.image} alt={destination.name} style={{ width: 56, height: 42, objectFit: "cover", borderRadius: 6 }} /> },
        { label: "Name", render: (destination) => <strong>{destination.name}</strong> },
        { label: "Country / region", render: (destination) => destination.country },
        { label: "Status", render: (destination) => destination.active ? <span className="badge badge-confirmed">Active</span> : <span className="badge badge-cancelled">Inactive</span> },
        { label: "Actions", render: (destination) => (
          <div className="row-actions">
            <button className="icon-btn" aria-label={`View ${destination.name}`} onClick={() => openDestination(destination)}><Icon name="eye" /></button>
            <button className="icon-btn" aria-label={`Edit ${destination.name}`} onClick={() => startEditDestination(destination)}><Icon name="edit" /></button>
            <button className="icon-btn danger" aria-label={`Delete ${destination.name}`} onClick={() => setDeleting(destination)}><Icon name="trash" /></button>
          </div>) },
      ]} />}

      {editing && (
        <Modal wide title={editing.id ? "Edit destination" : "Add destination"} onClose={closeEditor}>
          <form onSubmit={submit} noValidate className="admin-form">
            <div className="form-grid">
              <Field label="Name" htmlFor="d-name"><input id="d-name" value={editing.name} onChange={(event) => setEditing((form) => ({ ...form, name: event.target.value, slug: form.id ? form.slug : slugify(event.target.value) }))} /></Field>
              <Field label="Slug" htmlFor="d-slug"><input id="d-slug" value={editing.slug} onChange={set("slug")} /></Field>
              <Field label="Country / region" htmlFor="d-country"><input id="d-country" value={editing.country} onChange={set("country")} placeholder="Gilgit-Baltistan, Pakistan" /></Field>
              <Field label="Main image" htmlFor="d-img"><ImageField id="d-img" value={editing.image} onChange={set("image")} /></Field>
            </div>
            <TourImageUpload
              image={editing.image}
              file={selectedImage}
              previewUrl={imagePreviewUrl}
              error={imageError}
              disabled={saving}
              onSelect={selectImage}
              onRemove={() => { setSelectedImage(null); setImagePreviewUrl(""); setImageError(""); }}
            />
            <Field label="Description" htmlFor="d-desc"><textarea id="d-desc" rows="4" value={editing.description} onChange={set("description")} /></Field>
            <Field label="Best time to visit" htmlFor="d-best"><input id="d-best" value={editing.bestTime} onChange={set("bestTime")} /></Field>
            <div className="form-grid">
              <Field label="Key attractions" htmlFor="d-att" hint="One per line"><textarea id="d-att" rows="4" value={editing.attractionsText} onChange={set("attractionsText")} /></Field>
              <Field label="Gallery images" htmlFor="d-gal" hint="Approved /images/... or /uploads/destinations/... paths, one per line"><textarea id="d-gal" rows="4" value={editing.galleryText} onChange={set("galleryText")} /></Field>
            </div>
            <label className="check"><input type="checkbox" checked={editing.active} onChange={set("active")} /> Active (visible to visitors)</label>
            {error && <p className="form-msg error" role="alert">{error}</p>}
            {saving && <p className="muted small" role="status">Saving destination…</p>}
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={closeEditor} disabled={saving}>Cancel</button>
              <button className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : "Save destination"}</button>
            </div>
          </form>
        </Modal>
      )}
      {viewing && (
        <Modal title={viewing.name || viewing.title} onClose={() => { if (!viewLoading) setViewing(null); }}>
          {viewLoading && <p className="muted" role="status">Loading destination details…</p>}
          {viewing.error && <p className="form-msg error" role="alert">{viewing.error}</p>}
          {!viewLoading && !viewing.error && (
            <div className="admin-form">
              <SafeImage src={viewing.image} alt={viewing.name} className="admin-image-preview" />
              <p><strong>Country / region:</strong> {viewing.country}</p>
              <p><strong>Status:</strong> {viewing.active ? "Active" : "Inactive"}</p>
              <p>{viewing.description}</p>
              {viewing.bestTime && <p><strong>Best time to visit:</strong> {viewing.bestTime}</p>}
              {!!viewing.attractions?.length && <p><strong>Attractions:</strong> {viewing.attractions.join(", ")}</p>}
            </div>
          )}
        </Modal>
      )}
      {deleting && <ConfirmDialog
        title="Delete destination?"
        message={`“${deleting.name}” can be deleted only when it has no tours.`}
        onConfirm={remove}
        onCancel={() => { if (!deletingDestination) setDeleting(null); }}
      />}
    </>
  );
}
