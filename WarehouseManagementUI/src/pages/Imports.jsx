
import { useEffect, useState } from 'react'
import { apiFetch } from '../services/api'

const statusLabel = status => ({ Pending: 'Đang xử lý', Completed: 'Hoàn tất', Failed: 'Thất bại', Reversed: 'Đã hoàn tác' })[status] || 'Không rõ'

const SUPPLIER_API = '/api/Suppliers'
const PRODUCT_API = '/api/Products'
const IMPORT_API = '/api/Imports'

// Create an empty product detail row
const createEmptyDetail = () => ({
  productId: '',
  quantity: 1,
  unitCost: 0,
})

// Read API error message
async function getErrorMessage(response) {
  const text = await response.text()

  if (!text) {
    return `Yêu cầu thất bại: HTTP ${response.status}`
  }

  try {
    const data = JSON.parse(text)
    return data.message || data.title || data.error || text
  } catch {
    return text
  }
}

// Format currency
function formatCurrency(value) {
  return `${Number(value || 0).toLocaleString('vi-VN')} ₫`
}

// Format date
function formatDate(value) {
  if (!value) return '-'

  return new Date(value).toLocaleString('vi-VN')
}

function Imports() {
  // =========================
  // STATES
  // =========================

  const [suppliers, setSuppliers] = useState([])
  const [products, setProducts] = useState([])

  const [supplierId, setSupplierId] = useState('')
  const [details, setDetails] = useState([createEmptyDetail()])

  const [recentImports, setRecentImports] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // View Details modal states
  const [selectedImport, setSelectedImport] = useState(null)
  const [showDetail, setShowDetail] = useState(false)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // =========================
  // FETCH IMPORT HISTORY
  // =========================

  const fetchImports = async () => {
    const response = await apiFetch(IMPORT_API)

    if (!response.ok) {
      throw new Error(await getErrorMessage(response))
    }

    const data = await response.json()
    setRecentImports(data)
  }

  // =========================
  // FETCH SUPPLIERS AND PRODUCTS
  // =========================

  const fetchData = async () => {
    try {
      setLoading(true)
      setError('')

      const [supplierResponse, productResponse] = await Promise.all([
  apiFetch(SUPPLIER_API),
  apiFetch(PRODUCT_API),
])

      if (!supplierResponse.ok) {
        throw new Error(await getErrorMessage(supplierResponse))
      }

      if (!productResponse.ok) {
        throw new Error(await getErrorMessage(productResponse))
      }

      const supplierData = await supplierResponse.json()
      const productData = await productResponse.json()

      setSuppliers(
        supplierData.filter(supplier => supplier.status === 'Active')
      )

      setProducts(
        productData.filter(product => product.status === 'Active')
      )

    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // =========================
  // INITIAL DATA LOADING
  // =========================

  useEffect(() => {
    fetchData()

    fetchImports().catch(err => {
      setError(err.message)
    })
  }, [])

  // =========================
  // VIEW IMPORT DETAILS
  // =========================

  const handleViewDetails = async (importId) => {
    try {
      setLoadingDetail(true)
      setShowDetail(true)
      setSelectedImport(null)
      setError('')

      const response = await apiFetch(`${IMPORT_API}/${importId}`)

      if (!response.ok) {
        throw new Error(await getErrorMessage(response))
      }

      const data = await response.json()

      setSelectedImport(data)

    } catch (err) {
      setError(err.message)
      setShowDetail(false)
    } finally {
      setLoadingDetail(false)
    }
  }

  // Close details modal
  const handleCloseDetails = () => {
    setShowDetail(false)
    setSelectedImport(null)
  }

  // =========================
  // ADD PRODUCT DETAIL
  // =========================

  const handleAddDetail = () => {
    setDetails(previous => [
      ...previous,
      createEmptyDetail(),
    ])
  }

  // =========================
  // REMOVE PRODUCT DETAIL
  // =========================

  const handleRemoveDetail = (index) => {
    setDetails(previous =>
      previous.filter((_, i) => i !== index)
    )
  }

  // =========================
  // UPDATE PRODUCT DETAIL
  // =========================

  const handleDetailChange = (index, field, value) => {
    setDetails(previous =>
      previous.map((detail, i) =>
        i === index
          ? { ...detail, [field]: value }
          : detail
      )
    )
  }

  // =========================
  // CALCULATE TOTAL COST
  // =========================

  const totalCost = details.reduce(
    (total, detail) =>
      total +
      Number(detail.quantity || 0) *
      Number(detail.unitCost || 0),
    0
  )

  // =========================
  // RESET FORM
  // =========================

  const handleReset = () => {
    setSupplierId('')
    setDetails([createEmptyDetail()])
    setError('')
    setSuccess('')
  }

  // =========================
  // CREATE IMPORT RECEIPT
  // =========================

  const handleSubmit = async (e) => {
    e.preventDefault()

    try {
      setSaving(true)
      setError('')
      setSuccess('')

      // Validate supplier
      if (!supplierId) {
        throw new Error('Vui lòng chọn nhà cung cấp.')
      }

      // Validate details
      if (details.length === 0) {
        throw new Error('Vui lòng thêm ít nhất một sản phẩm.')
      }

      const invalidDetail = details.some(detail =>
        !detail.productId ||
        Number(detail.quantity) <= 0 ||
        Number(detail.unitCost) < 0
      )

      if (invalidDetail) {
        throw new Error(
          'Vui lòng kiểm tra sản phẩm, số lượng và đơn giá.'
        )
      }

      // Prepare request data
      const requestData = {
        supplierId: Number(supplierId),

        details: details.map(detail => ({
          productId: Number(detail.productId),
          quantity: Number(detail.quantity),
          unitCost: Number(detail.unitCost),
        })),
      }

      // Send import request
      const response = await apiFetch(IMPORT_API, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      })

      // Read response
      const responseText = await response.text()

      let result = {}

      try {
        result = JSON.parse(responseText)
      } catch {
        result = {
          message: responseText,
        }
      }

      // Always refresh import history
      let historyError = ''

      try {
        await fetchImports()
      } catch (err) {
        historyError = err.message
      }

      // Handle failed import
      if (!response.ok) {
        throw new Error(
          result.message ||
          result.error ||
          `Nhập kho thất bại: HTTP ${response.status}`
        )
      }

      // Handle successful import
      setSuccess(
        result.message ||
        'Đã xử lý phiếu nhập.'
      )

      if (historyError) {
        setError(
          `Đã nhập kho nhưng không thể cập nhật lịch sử: ${historyError}`
        )
      }

      // Reset form
      setSupplierId('')
      setDetails([createEmptyDetail()])

    } catch (err) {
      setError(err.message)

      // Refresh history again in case the request outcome is uncertain
      try {
        await fetchImports()
      } catch (historyErr) {
        setError(
          `${err.message}. Không thể cập nhật lịch sử nhập kho: ${historyErr.message}`
        )
      }

    } finally {
      setSaving(false)
    }
  }

  // =========================
  // LOADING SCREEN
  // =========================

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary"></div>

        <p className="text-secondary mt-2">
          Đang tải dữ liệu nhập kho...
        </p>
      </div>
    )
  }

  // =========================
  // MAIN UI
  // =========================

  return (
    <div>

      {/* =========================
          PAGE HEADER
      ========================= */}

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h4 className="fw-bold mb-1">
            Quản lý nhập kho
          </h4>

          <p className="text-secondary mb-0">
            Tạo và quản lý phiếu nhập kho
          </p>
        </div>
      </div>

      {/* =========================
          ERROR MESSAGE
      ========================= */}

      {error && (
        <div className="alert alert-danger">
          {error}
        </div>
      )}

      {/* =========================
          SUCCESS MESSAGE
      ========================= */}

      {success && (
        <div className="alert alert-success">
          {success}
        </div>
      )}

      {/* =========================
          CREATE IMPORT FORM
      ========================= */}

      <div className="card border-0 shadow-sm mb-4">

        <div className="card-header bg-white py-3">
          <h6 className="fw-bold mb-0">
            Tạo phiếu nhập
          </h6>
        </div>

        <div className="card-body">

          <form onSubmit={handleSubmit}>

            {/* Supplier */}

            <div className="row mb-4">
              <div className="col-md-6">

                <label className="form-label fw-semibold">
                  Nhà cung cấp <span className="text-danger">*</span>
                </label>

                <select
                  className="form-select"
                  value={supplierId}
                  onChange={e => setSupplierId(e.target.value)}
                  required
                >
                  <option value="">
                    Chọn nhà cung cấp
                  </option>

                  {suppliers.map(supplier => (
                    <option
                      key={supplier.supplierId}
                      value={supplier.supplierId}
                    >
                      {supplier.supplierCode} - {supplier.supplierName}
                    </option>
                  ))}
                </select>

              </div>
            </div>

            {/* Product details header */}

            <div className="d-flex justify-content-between align-items-center mb-3">

              <h6 className="fw-bold mb-0">
                Chi tiết nhập kho
              </h6>

              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={handleAddDetail}
              >
                <i className="bi bi-plus-lg me-1"></i>
                Thêm sản phẩm
              </button>

            </div>

            {/* Product details table */}

            <div className="table-responsive">

              <table className="table table-bordered align-middle">

                <thead className="table-light">
                  <tr>
                    <th style={{ width: '5%' }}>#</th>
                    <th style={{ width: '40%' }}>Sản phẩm</th>
                    <th style={{ width: '17%' }}>Số lượng</th>
                    <th style={{ width: '25%' }}>Đơn giá</th>
                    <th style={{ width: '13%' }}>Thao tác</th>
                  </tr>
                </thead>

                <tbody>

                  {details.map((detail, index) => (
                    <tr key={index}>

                      <td>{index + 1}</td>

                      {/* Product */}

                      <td>
                        <select
                          className="form-select"
                          value={detail.productId}
                          onChange={e =>
                            handleDetailChange(
                              index,
                              'productId',
                              e.target.value
                            )
                          }
                          required
                        >
                          <option value="">
                            Chọn sản phẩm
                          </option>

                          {products.map(product => (
                            <option
                              key={product.productId}
                              value={product.productId}
                            >
                              {product.productCode} - {product.productName}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Quantity */}

                      <td>
                        <input
                          type="number"
                          className="form-control"
                          min="1"
                          value={detail.quantity}
                          onChange={e =>
                            handleDetailChange(
                              index,
                              'quantity',
                              e.target.value
                            )
                          }
                          required
                        />
                      </td>

                      {/* Unit cost */}

                      <td>
                        <input
                          type="number"
                          className="form-control"
                          min="0"
                          step="0.01"
                          value={detail.unitCost}
                          onChange={e =>
                            handleDetailChange(
                              index,
                              'unitCost',
                              e.target.value
                            )
                          }
                          required
                        />
                      </td>

                      {/* Remove row */}

                      <td className="text-center">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleRemoveDetail(index)}
                          disabled={details.length === 1}
                          title="Xóa sản phẩm"
                        >
                          <i className="bi bi-trash"></i>
                        </button>
                      </td>

                    </tr>
                  ))}

                </tbody>

              </table>

            </div>

            {/* Total amount */}

            <div className="d-flex justify-content-end mb-4">

              <div className="text-end">

                <span className="text-secondary me-3">
                  Tổng tiền:
                </span>

                <span className="fw-bold fs-5">
                  {formatCurrency(totalCost)}
                </span>

              </div>

            </div>

            {/* Form actions */}

            <div className="d-flex justify-content-end gap-2">

              <button
                type="button"
                className="btn btn-light"
                onClick={handleReset}
                disabled={saving}
              >
                Đặt lại
              </button>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2"></span>
                    Đang xử lý...
                  </>
                ) : (
                  <>
                    <i className="bi bi-check-lg me-2"></i>
                    Tạo phiếu nhập
                  </>
                )}
              </button>

            </div>

          </form>

        </div>
      </div>

      {/* =========================
          IMPORT HISTORY
      ========================= */}

      <div className="card border-0 shadow-sm">

        <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">

          <h6 className="fw-bold mb-0">
            Lịch sử nhập kho ({recentImports.length})
          </h6>

          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={() =>
              fetchImports().catch(err => setError(err.message))
            }
          >
            <i className="bi bi-arrow-clockwise me-1"></i>
            Làm mới
          </button>

        </div>

        <div className="card-body">

          {recentImports.length === 0 ? (

            <p className="text-secondary text-center mb-0 py-3">
              Chưa có phiếu nhập nào.
            </p>

          ) : (

            <div className="table-responsive">

              <table className="table table-hover align-middle mb-0">

                <thead className="table-light">
                  <tr>
                    <th>Mã phiếu</th>
                    <th>Nhà cung cấp</th>
                    <th>Ngày tạo</th>
                    <th>Mặt hàng</th>
                    <th>Tổng tiền</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>

                <tbody>

                  {recentImports.map(receipt => {

                    const supplier = suppliers.find(
                      s => s.supplierId === receipt.supplierId
                    )

                    const totalAmount = (
                      receipt.details || []
                    ).reduce(
                      (total, detail) =>
                        total +
                        Number(detail.quantity) *
                        Number(detail.unitCost),
                      0
                    )

                    return (
                      <tr key={receipt.importReceiptId}>

                        <td className="fw-semibold">
                          {receipt.receiptCode}
                        </td>

                        <td>
                          {supplier
                            ? supplier.supplierName
                            : `Nhà cung cấp #${receipt.supplierId}`}
                        </td>

                        <td>
                          {formatDate(receipt.createdAt)}
                        </td>

                        <td>
                          {receipt.details?.length || 0} lines
                        </td>

                        <td className="fw-semibold">
                          {formatCurrency(totalAmount)}
                        </td>

                        {/* Status */}

                        <td>
                          <span
                            className={`badge ${
                              receipt.status === 'Completed'
                                ? 'bg-success'
                                : receipt.status === 'Failed'
                                  ? 'bg-danger'
                                  : 'bg-warning text-dark'
                            }`}
                          >
                            {statusLabel(receipt.status)}
                          </span>
                        </td>

                        {/* View details */}

                        <td>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() =>
                              handleViewDetails(receipt.importReceiptId)
                            }
                          >
                            <i className="bi bi-eye me-1"></i>
                            Xem
                          </button>
                        </td>

                      </tr>
                    )
                  })}

                </tbody>

              </table>

            </div>

          )}

        </div>
      </div>

      {/* =========================
          IMPORT DETAILS MODAL
      ========================= */}

      {showDetail && (

        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
        >

          <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">

            <div className="modal-content">

              {/* Modal header */}

              <div className="modal-header">

                <h5 className="modal-title fw-bold">
                  Chi tiết phiếu nhập
                </h5>

                <button
                  type="button"
                  className="btn-close"
                  onClick={handleCloseDetails}
                ></button>

              </div>

              {/* Modal body */}

              <div className="modal-body">

                {loadingDetail ? (

                  <div className="text-center py-5">
                    <div className="spinner-border text-primary"></div>

                    <p className="text-secondary mt-2 mb-0">
                      Đang tải chi tiết phiếu...
                    </p>
                  </div>

                ) : selectedImport ? (

                  <>

                    {/* Receipt information */}

                    <div className="row g-3 mb-4">

                      <div className="col-md-4">
                        <label className="text-secondary small">
                          Mã phiếu
                        </label>

                        <p className="fw-semibold mb-0">
                          {selectedImport.receiptCode}
                        </p>
                      </div>

                      <div className="col-md-4">
                        <label className="text-secondary small">
                          Nhà cung cấp
                        </label>

                        <p className="fw-semibold mb-0">
                          {suppliers.find(
                            s => s.supplierId === selectedImport.supplierId
                          )?.supplierName ||
                            `Nhà cung cấp #${selectedImport.supplierId}`}
                        </p>
                      </div>

                      <div className="col-md-4">
                        <label className="text-secondary small">
                          Trạng thái
                        </label>

                        <p className="mb-0">
                          <span
                            className={`badge ${
                              selectedImport.status === 'Completed'
                                ? 'bg-success'
                                : selectedImport.status === 'Failed'
                                  ? 'bg-danger'
                                  : 'bg-warning text-dark'
                            }`}
                          >
                            {statusLabel(selectedImport.status)}
                          </span>
                        </p>
                      </div>

                      <div className="col-md-4">
                        <label className="text-secondary small">
                          Ngày tạo
                        </label>

                        <p className="fw-semibold mb-0">
                          {formatDate(selectedImport.createdAt)}
                        </p>
                      </div>

                      <div className="col-md-4">
                        <label className="text-secondary small">
                          Ngày hoàn tất
                        </label>

                        <p className="fw-semibold mb-0">
                          {formatDate(selectedImport.completedAt)}
                        </p>
                      </div>

                    </div>

                    {/* Failure reason */}

                    {selectedImport.failureReason && (

                      <div className="alert alert-danger">
                        <strong>Lý do thất bại:</strong>
                        <p className="mb-0 mt-1">
                          {selectedImport.failureReason}
                        </p>
                      </div>

                    )}

                    {/* Product details */}

                    <h6 className="fw-bold mb-3">
                      Chi tiết sản phẩm
                    </h6>

                    <div className="table-responsive">

                      <table className="table table-bordered table-hover align-middle">

                        <thead className="table-light">
                          <tr>
                            <th style={{ width: '7%' }}>#</th>
                            <th>Sản phẩm</th>
                            <th style={{ width: '15%' }}>Số lượng</th>
                            <th style={{ width: '22%' }}>Đơn giá</th>
                            <th style={{ width: '22%' }}>Thành tiền</th>
                          </tr>
                        </thead>

                        <tbody>

                          {(selectedImport.details || []).map(
                            (detail, index) => {

                              const product = products.find(
                                p => p.productId === detail.productId
                              )

                              const subtotal =
                                Number(detail.quantity) *
                                Number(detail.unitCost)

                              return (
                                <tr key={detail.importDetailId || index}>

                                  <td>{index + 1}</td>

                                  <td>
                                    {product
                                      ? `${product.productCode} - ${product.productName}`
                                      : `Sản phẩm #${detail.productId}`}
                                  </td>

                                  <td>
                                    {detail.quantity}
                                  </td>

                                  <td>
                                    {formatCurrency(detail.unitCost)}
                                  </td>

                                  <td className="fw-semibold">
                                    {formatCurrency(subtotal)}
                                  </td>

                                </tr>
                              )
                            }
                          )}

                        </tbody>

                      </table>

                    </div>

                    {/* Total amount */}

                    <div className="d-flex justify-content-end mt-3">

                      <div className="text-end">

                        <span className="text-secondary me-3">
                          Tổng tiền:
                        </span>

                        <span className="fw-bold fs-5">
                          {formatCurrency(
                            (selectedImport.details || []).reduce(
                              (total, detail) =>
                                total +
                                Number(detail.quantity) *
                                Number(detail.unitCost),
                              0
                            )
                          )}
                        </span>

                      </div>

                    </div>

                  </>

                ) : (

                  <p className="text-secondary text-center py-3">
                    Chưa có chi tiết phiếu.
                  </p>

                )}

              </div>

              {/* Modal footer */}

              <div className="modal-footer">

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleCloseDetails}
                >
                  Đóng
                </button>

              </div>

            </div>
          </div>
        </div>

      )}

    </div>
  )
}

export default Imports