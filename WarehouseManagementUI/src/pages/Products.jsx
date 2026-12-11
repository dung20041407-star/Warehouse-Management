import { useEffect, useState } from 'react'
import { apiFetch } from '../services/api'

const API_URL = '/api/Products'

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

  if (!text) return `Yêu cầu thất bại: HTTP ${response.status}`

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
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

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

  // Client-side filters leave the existing API and payloads unchanged.
  const categories = [...new Set(products.map(product => product.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'))
  const filteredProducts = products.filter(product =>
    (!categoryFilter || product.category === categoryFilter) &&
    (!statusFilter || product.status === statusFilter) &&
    ((product.productCode || '').toLowerCase().includes(search.toLowerCase()) ||
      (product.productName || '').toLowerCase().includes(search.toLowerCase()))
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

    if (!window.confirm(
      `Bạn có chắc muốn ${newStatus === 'Active' ? 'kích hoạt' : 'ngừng hoạt động'} "${product.productName}"?`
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
      alert(`Không thể đổi trạng thái: ${err.message}`)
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
          <h4 className="fw-bold mb-1">Sản phẩm</h4>
          <p className="text-secondary mb-0">
            Quản lý danh mục sản phẩm trong kho
          </p>
        </div>

        <button className="btn btn-primary" onClick={handleAddClick}>
          <i className="bi bi-plus-lg me-2"></i>
          Thêm sản phẩm
        </button>
      </div>

      <div className="catalog-summary">
        <div className="catalog-summary-item"><span className="catalog-summary-icon purple"><i className="bi bi-box-seam" /></span><div><span>Tổng sản phẩm</span><strong>{products.length}</strong></div></div>
        <div className="catalog-summary-item"><span className="catalog-summary-icon green"><i className="bi bi-check-circle" /></span><div><span>Đang hoạt động</span><strong>{products.filter(product => product.status === 'Active').length}</strong></div></div>
        <div className="catalog-summary-item"><span className="catalog-summary-icon orange"><i className="bi bi-grid" /></span><div><span>Danh mục</span><strong>{categories.length}</strong></div></div>
      </div>

      {/* Product table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0">
              Danh sách sản phẩm ({filteredProducts.length})
            </h6>

            <div className="catalog-filters">
              <label className="catalog-search"><i className="bi bi-search" /><span className="visually-hidden">Tìm sản phẩm</span><input type="search" className="form-control" placeholder="Tìm mã hoặc tên sản phẩm..." value={search} onChange={e => setSearch(e.target.value)} /></label>
              <select className="form-select" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} aria-label="Lọc theo danh mục"><option value="">Mọi danh mục</option>{categories.map(category => <option key={category} value={category}>{category}</option>)}</select>
              <select className="form-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Lọc theo trạng thái"><option value="">Mọi trạng thái</option><option value="Active">Hoạt động</option><option value="Inactive">Ngừng hoạt động</option></select>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary"></div>
              <p className="text-secondary mt-2">Đang tải sản phẩm...</p>
            </div>
          ) : error ? (
            <div className="alert alert-danger">
              Không thể tải sản phẩm: {error}
              <button
                className="btn btn-sm btn-outline-danger ms-3"
                onClick={fetchProducts}
              >
                Thử lại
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
                    <th>Mã sản phẩm</th>
                    <th>Tên sản phẩm</th>
                    <th>Mô tả</th>
                    <th>Danh mục</th>
                    <th>Thương hiệu</th>
                    <th>Đơn vị</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center text-secondary py-4">
                        Không tìm thấy sản phẩm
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
                            ) : <div className="product-name-cell"><span className="product-name-icon"><i className="bi bi-box-seam" /></span><strong>{product.productName}</strong></div>}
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
    title="Nhấn để đổi trạng thái"
  >
    {product.status === 'Active' ? 'Hoạt động' : 'Ngừng hoạt động'}
  </button>
</td>

                          <td>
                            {isEditing ? (
                              <div className="d-flex gap-1">
                                <button
                                  className="btn btn-sm btn-success"
                                  onClick={() => handleSaveEdit(product.productId)}
                                  disabled={savingEdit}
                                  title="Lưu"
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
                                  title="Hủy"
                                >
                                  <i className="bi bi-x-lg"></i>
                                </button>
                              </div>
                            ) : (
                              <button
  className="btn btn-sm btn-outline-primary"
  onClick={() => handleEditClick(product)}
>
  Sửa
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
                    <h5 className="modal-title fw-bold">Thêm sản phẩm</h5>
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
                      <label className="form-label">Mã sản phẩm</label>
                      <input
                        className="form-control"
                        name="productCode"
                        value={formData.productCode}
                        onChange={handleInputChange}
                        required
                      />
                    </div>

                    <div className="mb-3">
                      <label className="form-label">Tên sản phẩm</label>
                      <input
                        className="form-control"
                        name="productName"
                        value={formData.productName}
                        onChange={handleInputChange}
                        required
                      />
                    </div>

                    <div className="mb-3">
                      <label className="form-label">Mô tả</label>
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
                        <label className="form-label">Đơn vị</label>
                        <input
                          className="form-control"
                          name="unit"
                          value={formData.unit}
                          onChange={handleInputChange}
                          required
                        />
                      </div>

                      <div className="col-md-6 mb-3">
                        <label className="form-label">Danh mục</label>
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
                      <label className="form-label">Thương hiệu</label>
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
                      Hủy
                    </button>

                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={saving}
                    >
                      {saving ? 'Đang lưu...' : 'Thêm sản phẩm'}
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