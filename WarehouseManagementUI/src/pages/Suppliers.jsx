import { useEffect, useState } from 'react'
import { apiFetch } from '../services/api'

const API_URL = '/api/Suppliers'

const emptyForm = {
  supplierCode: '',
  supplierName: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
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

function Suppliers() {
  const [suppliers, setSuppliers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  // Add Supplier modal
  const [showModal, setShowModal] = useState(false)
  const [formData, setFormData] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  // Inline editing
  const [editingId, setEditingId] = useState(null)
  const [editData, setEditData] = useState({})
  const [editError, setEditError] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  // Fetch suppliers
  const fetchSuppliers = async () => {
    try {
      setError('')

      const response = await apiFetch(API_URL)

      if (!response.ok) {
        throw new Error(await getErrorMessage(response))
      }

      const data = await response.json()
      setSuppliers(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSuppliers()
  }, [])

  // Search
  const filteredSuppliers = suppliers.filter((supplier) =>
    supplier.supplierCode.toLowerCase().includes(search.toLowerCase()) ||
    supplier.supplierName.toLowerCase().includes(search.toLowerCase())
  )

  // Start editing
  const handleEditClick = (supplier) => {
    setEditingId(supplier.supplierId)

    setEditData({
      supplierCode: supplier.supplierCode,
      supplierName: supplier.supplierName,
      contactPerson: supplier.contactPerson || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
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
  const handleSaveEdit = async (supplierId) => {
    try {
      setSavingEdit(true)
      setEditError('')

      const response = await apiFetch(`${API_URL}/${supplierId}`, {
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
      await fetchSuppliers()
    } catch (err) {
      setEditError(err.message)
    } finally {
      setSavingEdit(false)
    }
  }

  // Activate / Deactivate
  const handleStatusChange = async (supplier) => {
    const newStatus =
      supplier.status === 'Active' ? 'Inactive' : 'Active'

    if (!window.confirm(
      `Bạn có chắc muốn ${newStatus === 'Active' ? 'kích hoạt' : 'ngừng hoạt động'} "${supplier.supplierName}"?`
    )) {
      return
    }

    try {
      const response = await apiFetch(
        `${API_URL}/${supplier.supplierId}/status`,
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

      await fetchSuppliers()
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

  // Add supplier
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
      await fetchSuppliers()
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
          <h4 className="fw-bold mb-1">Nhà cung cấp</h4>
          <p className="text-secondary mb-0">
            Quản lý danh sách nhà cung cấp
          </p>
        </div>

        <button className="btn btn-primary" onClick={handleAddClick}>
          <i className="bi bi-plus-lg me-2"></i>
          Thêm nhà cung cấp
        </button>
      </div>

      {/* Supplier table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0">
              Danh sách nhà cung cấp ({filteredSuppliers.length})
            </h6>

            <input
              type="text"
              className="form-control"
              placeholder="Tìm theo mã hoặc tên..."
              style={{ width: '280px' }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary"></div>
              <p className="text-secondary mt-2">Đang tải nhà cung cấp...</p>
            </div>
          ) : error ? (
            <div className="alert alert-danger">
              Không thể tải nhà cung cấp: {error}
              <button
                className="btn btn-sm btn-outline-danger ms-3"
                onClick={fetchSuppliers}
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
    tableLayout: 'fixed',
  }}
>
  <colgroup>
    <col style={{ width: '10%' }} /> {/* Supplier Code */}
    <col style={{ width: '20%' }} /> {/* Supplier Name */}
    <col style={{ width: '11%' }} /> {/* Contact Person */}
    <col style={{ width: '10%' }} /> {/* Phone */}
    <col style={{ width: '10%' }} /> {/* Email */}
    <col style={{ width: '23%' }} /> {/* Address */}
    <col style={{ width: '10%' }} />  {/* Status */}
    <col style={{ width: '6%' }} /> {/* Actions */}
  </colgroup>
                <thead className="table-light">
                  <tr>
                    <th>Mã nhà cung cấp</th>
                    <th>Tên nhà cung cấp</th>
                    <th>Người liên hệ</th>
                    <th>Số điện thoại</th>
                    <th>Email</th>
                    <th>Địa chỉ</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredSuppliers.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center text-secondary py-4">
                        Không tìm thấy nhà cung cấp
                      </td>
                    </tr>
                  ) : (
                    filteredSuppliers.map((supplier) => {
                      const isEditing = editingId === supplier.supplierId

                      return (
                        <tr key={supplier.supplierId}>
                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="supplierCode"
                                value={editData.supplierCode}
                                onChange={handleEditChange}
                                required
                              />
                            ) : (
                              <span className="fw-semibold">
                                {supplier.supplierCode}
                              </span>
                            )}
                          </td>

                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="supplierName"
                                value={editData.supplierName}
                                onChange={handleEditChange}
                                required
                              />
                            ) : supplier.supplierName}
                          </td>

                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="contactPerson"
                                value={editData.contactPerson}
                                onChange={handleEditChange}
                              />
                            ) : supplier.contactPerson}
                          </td>

                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="phone"
                                value={editData.phone}
                                onChange={handleEditChange}
                              />
                            ) : supplier.phone}
                          </td>

                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="email"
                                value={editData.email}
                                onChange={handleEditChange}
                              />
                            ) : supplier.email}
                          </td>

                          <td>
                            {isEditing ? (
                              <input
                                className="form-control form-control-sm"
                                name="address"
                                value={editData.address}
                                onChange={handleEditChange}
                              />
                            ) : supplier.address}
                          </td>

                          <td>
  <button
    type="button"
    className={`badge border-0 ${
      supplier.status === 'Active'
        ? 'bg-success'
        : 'bg-secondary'
    }`}
    style={{
      display: 'inline-block',
      width: '75px',
      textAlign: 'center',
      cursor: 'pointer',
    }}
    onClick={() => handleStatusChange(supplier)}
  >
    {supplier.status === 'Active' ? 'Hoạt động' : 'Ngừng hoạt động'}
  </button>
</td>

                          <td>
                            {isEditing ? (
                              <div className="d-flex gap-1">
                                <button
                                  className="btn btn-sm btn-success"
                                  onClick={() => handleSaveEdit(supplier.supplierId)}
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
                              <div className="d-flex gap-2">
                                <button
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => handleEditClick(supplier)}
                                >
                                  Sửa
                                </button>

                              </div>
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

      {/* Add Supplier modal */}
      {showModal && (
        <>
          <div className="modal fade show d-block" tabIndex="-1" role="dialog">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content border-0 shadow">
                <form onSubmit={handleAddSubmit}>
                  <div className="modal-header">
                    <h5 className="modal-title fw-bold">Thêm nhà cung cấp</h5>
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
                      <label className="form-label">Mã nhà cung cấp</label>
                      <input
                        className="form-control"
                        name="supplierCode"
                        value={formData.supplierCode}
                        onChange={handleInputChange}
                        required
                      />
                    </div>

                    <div className="mb-3">
                      <label className="form-label">Tên nhà cung cấp</label>
                      <input
                        className="form-control"
                        name="supplierName"
                        value={formData.supplierName}
                        onChange={handleInputChange}
                        required
                      />
                    </div>

                    <div className="mb-3">
                      <label className="form-label">Người liên hệ</label>
                      <input
                        className="form-control"
                        name="contactPerson"
                        value={formData.contactPerson}
                        onChange={handleInputChange}
                      />
                    </div>

                    <div className="row">
                      <div className="col-md-6 mb-3">
                        <label className="form-label">Số điện thoại</label>
                        <input
                          className="form-control"
                          name="phone"
                          value={formData.phone}
                          onChange={handleInputChange}
                        />
                      </div>

                      <div className="col-md-6 mb-3">
                        <label className="form-label">Email</label>
                        <input
                          type="email"
                          className="form-control"
                          name="email"
                          value={formData.email}
                          onChange={handleInputChange}
                        />
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="form-label">Địa chỉ</label>
                      <textarea
                        className="form-control"
                        name="address"
                        rows="3"
                        value={formData.address}
                        onChange={handleInputChange}
                      ></textarea>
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
                      {saving ? 'Đang lưu...' : 'Thêm nhà cung cấp'}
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

export default Suppliers