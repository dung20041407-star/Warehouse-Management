import { useEffect, useState } from 'react'
import { apiFetch } from '../services/api'

const API_URL = 'https://localhost:7151/api/Products'

const emptyForm = {
  productCode: '',
  productName: '',
  description: '',
  unit: '',
  category: '',
  brand: '',
}

async function getErrorMessage(response) {
  const text = await response.text()

  if (!text) return `Request failed: HTTP ${response.status}`

  try {
    const data = JSON.parse(text)
    return data.message || data.title || text
  } catch {
    return text
  }
}

function Products() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  // Add Product modal
  const [showModal, setShowModal] = useState(false)
  const [formData, setFormData] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  // Inline editing
  const [editingId, setEditingId] = useState(null)
  const [editData, setEditData] = useState({})
  const [editError, setEditError] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  // Fetch products
  const fetchProducts = async () => {
    try {
      setError('')

      const response = await apiFetch(API_URL)

      if (!response.ok) {
        throw new Error(await getErrorMessage(response))
      }

      const data = await response.json()
      setProducts(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProducts()
  }, [])

  // Search
  const filteredProducts = products.filter((product) =>
    product.productCode.toLowerCase().includes(search.toLowerCase()) ||
    product.productName.toLowerCase().includes(search.toLowerCase())
  )

  // Start editing
  const handleEditClick = (product) => {
    setEditingId(product.productId)

    setEditData({
      productCode: product.productCode,
      productName: product.productName,
      description: product.description || '',
      unit: product.unit,
      category: product.category,
      brand: product.brand,
    })

    setEditError('')
  }

  // Change editing fields
  const handleEditChange = (e) => {
    const { name, value } = e.target

    setEditData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Cancel editing
  const handleCancelEdit = () => {
    setEditingId(null)
    setEditData({})
    setEditError('')
  }

  // Save editing
  const handleSaveEdit = async (productId) => {
    try {
      setSavingEdit(true)
      setEditError('')

      const response = await apiFetch(`${API_URL}/${productId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(editData),
      })

      if (!response.ok) {
        throw new Error(await getErrorMessage(response))
      }

      setEditingId(null)
      setEditData({})
      await fetchProducts()
    } catch (err) {
      setEditError(err.message)
    } finally {
      setSavingEdit(false)
    }
  }

  // Activate / Deactivate
  const handleStatusChange = async (product) => {
    const newStatus =
      product.status === 'Active' ? 'Inactive' : 'Active'

    const action = newStatus === 'Active' ? 'activate' : 'deactivate'

    if (!window.confirm(
      `Are you sure you want to ${action} "${product.productName}"?`
    )) {
      return
    }

    try {
      const response = await apiFetch(
  `${API_URL}/${product.productId}/status`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ status: newStatus }),
        }
      )

      if (!response.ok) {
        throw new Error(await getErrorMessage(response))
      }

      await fetchProducts()
    } catch (err) {
      alert(`Cannot change product status: ${err.message}`)
    }
  }

  // Open Add modal
  const handleAddClick = () => {
    setFormData(emptyForm)
    setFormError('')
    setShowModal(true)
  }

  // Change Add form
  const handleInputChange = (e) => {
    const { name, value } = e.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Add product
  const handleAddSubmit = async (e) => {
    e.preventDefault()

    try {
      setSaving(true)
      setFormError('')

      const response = await apiFetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      if (!response.ok) {
        throw new Error(await getErrorMessage(response))
      }

      setShowModal(false)
      setFormData(emptyForm)
      await fetchProducts()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      {/* Page header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h4 className="fw-bold mb-1">Products</h4>
          <p className="text-secondary mb-0">
            Manage your warehouse products
          </p>
        </div>

        <button className="btn btn-primary" onClick={handleAddClick}>
          <i className="bi bi-plus-lg me-2"></i>
          Add Product
        </button>
      </div>

      {/* Product table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0">
              Product List ({filteredProducts.length})
            </h6>

            <input
              type="text"
              className="form-control"
              placeholder="Search by code or name..."
              style={{ width: '280px' }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary"></div>
              <p className="text-secondary mt-2">Loading products...</p>
            </div>
          ) : error ? (
            <div className="alert alert-danger">
              Cannot load products: {error}
              <button
                className="btn btn-sm btn-outline-danger ms-3"
                onClick={fetchProducts}
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="table-responsive">
  <table
    className="table table-hover align-middle"
    style={{
      width: '100%',
      minWidth: '1200px',
      tableLayout: 'fixed'
    }}
  >
    <colgroup>
      <col style={{ width: '10%' }} /> {/* Product Code */}
      <col style={{ width: '22%' }} /> {/* Product Name */}
      <col style={{ width: '22%' }} /> {/* Description */}
      <col style={{ width: '10%' }} /> {/* Category */}
      <col style={{ width: '10%' }} /> {/* Brand */}
      <col style={{ width: '10%' }} />  {/* Unit */}
      <col style={{ width: '10%' }} /> {/* Status */}
      <col style={{ width: '6%' }} /> {/* Actions */}
    </colgroup>
                <thead className="table-light">
                  <tr>
                    <th>Product Code</th>
                    <th>Product Name</th>
                    <th>Description</th>
                    <th>Category</th>
                    <th>Brand</th>
                    <th>Unit</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center text-secondary py-4">
                        No products found
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((product) => {
                      const isEditing = editingId === product.productId

                      return (
                        <tr key={product.productId}>
                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="productCode"
                                value={editData.productCode}
                                onChange={handleEditChange}
                                required
                              />
                            ) : (
                              <span className="fw-semibold">
                                {product.productCode}
                              </span>
                            )}
                          </td>

                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="productName"
                                value={editData.productName}
                                onChange={handleEditChange}
                                required
                              />
                            ) : product.productName}
                          </td>

                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="description"
                                value={editData.description}
                                onChange={handleEditChange}
                              />
                            ) : product.description}
                          </td>

                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="category"
                                value={editData.category}
                                onChange={handleEditChange}
                                required
                              />
                            ) : product.category}
                          </td>

                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="brand"
                                value={editData.brand}
                                onChange={handleEditChange}
                                required
                              />
                            ) : product.brand}
                          </td>

                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="unit"
                                value={editData.unit}
                                onChange={handleEditChange}
                                required
                              />
                            ) : product.unit}
                          </td>

                          <td>
  <button
    className={`badge border-0 ${
      product.status === 'Active'
        ? 'bg-success'
        : 'bg-secondary'
    }`}
    style={{
      display: 'inline-block',
      width: '85px',
      textAlign: 'center',
      cursor: 'pointer'
    }}
    onClick={() => handleStatusChange(product)}
    disabled={isEditing}
    title="Click to change status"
  >
    {product.status}
  </button>
</td>

                          <td>
                            {isEditing ? (
                              <div className="d-flex gap-1">
                                <button
                                  className="btn btn-sm btn-success"
                                  onClick={() => handleSaveEdit(product.productId)}
                                  disabled={savingEdit}
                                  title="Save"
                                >
                                  {savingEdit ? (
                                    <span className="spinner-border spinner-border-sm"></span>
                                  ) : (
                                    <i className="bi bi-check-lg"></i>
                                  )}
                                </button>

                                <button
                                  className="btn btn-sm btn-outline-secondary"
                                  onClick={handleCancelEdit}
                                  disabled={savingEdit}
                                  title="Cancel"
                                >
                                  <i className="bi bi-x-lg"></i>
                                </button>
                              </div>
                            ) : (
                              <button
  className="btn btn-sm btn-outline-primary"
  onClick={() => handleEditClick(product)}
>
  Edit
</button>
                            )}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {editError && (
            <div className="alert alert-danger mt-3 mb-0">
              {editError}
            </div>
          )}
        </div>
      </div>

      {/* Add Product modal */}
      {showModal && (
        <>
          <div className="modal fade show d-block" tabIndex="-1" role="dialog">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 shadow">
                <form onSubmit={handleAddSubmit}>
                  <div className="modal-header">
                    <h5 className="modal-title fw-bold">Add Product</h5>
                    <button
                      type="button"
                      className="btn-close"
                      onClick={() => setShowModal(false)}
                    ></button>
                  </div>

                  <div className="modal-body">
                    {formError && (
                      <div className="alert alert-danger">{formError}</div>
                    )}

                    <div className="mb-3">
                      <label className="form-label">Product Code</label>
                      <input
                        className="form-control"
                        name="productCode"
                        value={formData.productCode}
                        onChange={handleInputChange}
                        required
                      />
                    </div>

                    <div className="mb-3">
                      <label className="form-label">Product Name</label>
                      <input
                        className="form-control"
                        name="productName"
                        value={formData.productName}
                        onChange={handleInputChange}
                        required
                      />
                    </div>

                    <div className="mb-3">
                      <label className="form-label">Description</label>
                      <textarea
                        className="form-control"
                        name="description"
                        rows="3"
                        value={formData.description}
                        onChange={handleInputChange}
                      ></textarea>
                    </div>

                    <div className="row">
                      <div className="col-md-6 mb-3">
                        <label className="form-label">Unit</label>
                        <input
                          className="form-control"
                          name="unit"
                          value={formData.unit}
                          onChange={handleInputChange}
                          required
                        />
                      </div>

                      <div className="col-md-6 mb-3">
                        <label className="form-label">Category</label>
                        <input
                          className="form-control"
                          name="category"
                          value={formData.category}
                          onChange={handleInputChange}
                          required
                        />
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="form-label">Brand</label>
                      <input
                        className="form-control"
                        name="brand"
                        value={formData.brand}
                        onChange={handleInputChange}
                        required
                      />
                    </div>
                  </div>

                  <div className="modal-footer">
                    <button
                      type="button"
                      className="btn btn-light"
                      onClick={() => setShowModal(false)}
                      disabled={saving}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={saving}
                    >
                      {saving ? 'Saving...' : 'Add Product'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>

          <div className="modal-backdrop fade show"></div>
        </>
      )}
    </div>
  )
}

export default Products