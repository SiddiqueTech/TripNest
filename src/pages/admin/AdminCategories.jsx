import { useEffect, useState } from "react";
import { usePaged } from "../../hooks/usePaged";
import { useToast } from "../../context/ToastContext";
import {
  createAdminCategory,
  deleteAdminCategory,
  getAdminCategories,
  updateAdminCategory,
} from "../../services/api";
import { slugify } from "../../utils/format";
import { ConfirmDialog, DataTable, Field, Modal, PageHeader } from "../../components/common/common";
import Icon from "../../components/common/Icon";

const blankCategory = { name: "", slug: "", description: "", active: true };

export default function AdminCategories() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const rows = categories;
  const pager = usePaged(rows, 8);
  const set = (key) => (event) => setEditing((current) => ({
    ...current,
    [key]: event.target.type === "checkbox" ? event.target.checked : event.target.value,
  }));

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      getAdminCategories({ page: 1, limit: 100, q: query.trim(), status: "all", sort: "name" })
        .then((result) => { if (active) setCategories(result.data); })
        .catch((requestError) => { if (active) setError(requestError.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [query, reload]);

  const submit = async (event) => {
    event.preventDefault();
    if (!editing) return;
    setError("");
    try {
      const payload = {
        name: editing.name.trim(),
        slug: editing.slug.trim(),
        description: editing.description.trim(),
        active: editing.active,
      };
      if (editing.id) await updateAdminCategory(editing.id, payload);
      else await createAdminCategory(payload);
      toast.success(editing.id ? "Category updated." : "Category created.");
      setEditing(null);
      setReload((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const remove = async () => {
    try {
      await deleteAdminCategory(deleting.id);
      setCategories((items) => items.filter((category) => category.id !== deleting.id));
      toast.success("Category deleted.");
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <>
      <PageHeader title="Manage Categories" subtitle={loading ? "Loading categories…" : `${categories.length} categories`}>
        <button className="btn btn-primary" onClick={() => { setError(""); setEditing({ ...blankCategory }); }}>
          <Icon name="plus" size={16} /> Add category
        </button>
      </PageHeader>
      <div className="filters">
        <div className="field filter-wide">
          <label htmlFor="ac-q">Search</label>
          <input id="ac-q" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search categories" />
        </div>
      </div>
      {loading && <p className="muted" role="status">Loading categories…</p>}
      {error && !editing && <p className="form-msg error" role="alert">{error} <button className="btn btn-ghost btn-sm" onClick={() => setReload((value) => value + 1)}>Retry</button></p>}
      {!loading && !error && (
        <DataTable rows={pager.pageItems} pager={pager} empty="No categories found." columns={[
          { label: "Name", render: (category) => <strong>{category.name}</strong> },
          { label: "Slug", render: (category) => category.slug },
          { label: "Description", render: (category) => category.description || "—" },
          { label: "Status", render: (category) => category.active ? <span className="badge badge-confirmed">Active</span> : <span className="badge badge-cancelled">Inactive</span> },
          { label: "Actions", render: (category) => (
            <div className="row-actions">
              <button className="icon-btn" aria-label={`Edit ${category.name}`} onClick={() => { setError(""); setEditing({ ...category }); }}><Icon name="edit" /></button>
              <button className="icon-btn danger" aria-label={`Delete ${category.name}`} onClick={() => setDeleting(category)}><Icon name="trash" /></button>
            </div>
          ) },
        ]} />
      )}

      {editing && (
        <Modal title={editing.id ? "Edit category" : "Add category"} onClose={() => setEditing(null)}>
          <form onSubmit={submit} noValidate className="admin-form">
            <Field label="Name" htmlFor="category-name">
              <input
                id="category-name"
                value={editing.name}
                onChange={(event) => setEditing((category) => ({
                  ...category,
                  name: event.target.value,
                  slug: category.id ? category.slug : slugify(event.target.value),
                }))}
                required
                minLength={2}
                maxLength={60}
              />
            </Field>
            <Field label="Slug" htmlFor="category-slug">
              <input id="category-slug" value={editing.slug} onChange={set("slug")} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" />
            </Field>
            <Field label="Description" htmlFor="category-description">
              <textarea id="category-description" rows="3" maxLength={300} value={editing.description} onChange={set("description")} />
            </Field>
            <label className="check"><input type="checkbox" checked={editing.active} onChange={set("active")} /> Active</label>
            {error && <p className="form-msg error" role="alert">{error}</p>}
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn btn-primary">Save category</button>
            </div>
          </form>
        </Modal>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete category?"
          message={`“${deleting.name}” cannot be deleted while any tour references it.`}
          onConfirm={remove}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
