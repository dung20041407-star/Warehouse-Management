import { useEffect, useState } from 'react'
import { apiFetch } from '../services/api'

const statusLabel = status => ({ Pending: 'Đang xử lý', Completed: 'Hoàn tất', Failed: 'Thất bại', Reversed: 'Đã hoàn tác' })[status] || 'Không rõ'

const PRODUCT_API = '/api/Products'
const INVENTORY_API = '/api/Inventory'
const EXPORT_API = '/api/Exports'

const emptyDetail = () => ({
  key: crypto.randomUUID(),
  productId: '',
  quantity: 1,
  lots: [],
  allocations: [{ lotId: '', quantity: 0 }],
})

async function getErrorMessage(response) {
  const text = await response.text()

  if (!text) {
    return `Yêu cầu thất bại: HTTP ${response.status}`
  }

  try {
    const data = JSON.parse(text)

    if (typeof data === 'string') return data
    if (data.message) return data.message
    if (data.title) return data.title
    if (data.errors) {
      return Object.values(data.errors).flat().join('\n')
    }

    return text
  } catch {
    return text
  }
}

function formatDate(value) {
  if (!value) return '-'

  return new Date(value).toLocaleString('vi-VN')
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('vi-VN')
}

function getStatusBadge(status) {
  const styles = {
    Pending: 'bg-warning text-dark',
    Completed: 'bg-success',
    Failed: 'bg-danger',
    Reversed: 'bg-secondary',
  }

  return (
    <span className={`badge ${styles[status] || 'bg-secondary'}`}>
      {statusLabel(status)}
    </span>
  )
}

function Exports() {
  const [products, setProducts] = useState([])
  const [receipts, setReceipts] = useState([])

  const [recipient, setRecipient] = useState('')
  const [purpose, setPurpose] = useState('')
  const [details, setDetails] = useState([emptyDetail()])

  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [selectedReceipt, setSelectedReceipt] = useState(null)
  const [retryDetails, setRetryDetails] = useState([])
  const [retryLoading, setRetryLoading] = useState(false)
  const [processing, setProcessing] = useState(false)

  useEffect(() => {
    loadInitialData()
  }, [])

  async function loadInitialData() {
    setLoading(true)
    setError('')

    try {
const [productResponse, exportResponse] = await Promise.all([
  apiFetch(PRODUCT_API),
  apiFetch(EXPORT_API),
])

      if (!productResponse.ok) {
        throw new Error(await getErrorMessage(productResponse))
      }

      if (!exportResponse.ok) {
        throw new Error(await getErrorMessage(exportResponse))
      }

      const productData = await productResponse.json()
      const exportData = await exportResponse.json()

      setProducts(
        productData.filter(product => product.status === 'Active')
      )

      setReceipts(exportData)
    } catch (err) {
      setError(err.message || 'Không thể tải dữ liệu xuất kho.')
    } finally {
      setLoading(false)
    }
  }

  async function loadLots(productId) {
    if (!productId) return []

const response = await apiFetch(
  `${INVENTORY_API}/${productId}/lots`
)

    if (!response.ok) {
      throw new Error(await getErrorMessage(response))
    }

    const data = await response.json()

    return data.filter(lot => lot.remainingQuantity > 0)
  }

  function updateDetail(key, field, value) {
    setDetails(current =>
      current.map(detail =>
        detail.key === key
          ? { ...detail, [field]: value }
          : detail
      )
    )
  }

  async function handleProductChange(key, productId) {
    setError('')

    updateDetail(key, 'productId', productId)
    updateDetail(key, 'lots', [])
    updateDetail(key, 'allocations', [
      { lotId: '', quantity: 0 },
    ])

    if (!productId) return

    try {
      const lots = await loadLots(productId)

      setDetails(current =>
        current.map(detail =>
          detail.key === key
            ? { ...detail, lots }
            : detail
        )
      )
    } catch (err) {
      setError(err.message || 'Không thể tải lô hàng.')
    }
  }

  function addDetail() {
    setDetails(current => [...current, emptyDetail()])
  }

  function removeDetail(key) {
    setDetails(current =>
      current.length > 1
        ? current.filter(detail => detail.key !== key)
        : current
    )
  }

  function addAllocation(key) {
    setDetails(current =>
      current.map(detail =>
        detail.key === key
          ? {
              ...detail,
              allocations: [
                ...detail.allocations,
                { lotId: '', quantity: 0 },
              ],
            }
          : detail
      )
    )
  }

  function updateAllocation(key, index, field, value) {
    setDetails(current =>
      current.map(detail => {
        if (detail.key !== key) return detail

        const allocations = detail.allocations.map((allocation, i) =>
          i === index
            ? { ...allocation, [field]: value }
            : allocation
        )

        return { ...detail, allocations }
      })
    )
  }

  function removeAllocation(key, index) {
    setDetails(current =>
      current.map(detail => {
        if (detail.key !== key) return detail

        return {
          ...detail,
          allocations: detail.allocations.filter(
            (_, i) => i !== index
          ),
        }
      })
    )
  }

  function getAllocationSummary(detail) {
    const total = detail.allocations.reduce(
      (sum, allocation) => sum + Number(allocation.quantity || 0),
      0
    )

    return total
  }

  function validateDetails(items) {
    for (let i = 0; i < items.length; i++) {
      const detail = items[i]
      const quantity = Number(detail.quantity)

      if (!detail.productId) {
        return `Vui lòng chọn sản phẩm ở dòng ${i + 1}.`
      }

      if (!Number.isInteger(quantity) || quantity <= 0) {
        return `Số lượng xuất không hợp lệ ở dòng ${i + 1}.`
      }

      if (!detail.allocations.length) {
        return `Vui lòng chọn ít nhất một lô ở dòng ${i + 1}.`
      }

      const allocations = detail.allocations.filter(
        allocation =>
          allocation.lotId && Number(allocation.quantity) > 0
      )

      if (allocations.length !== detail.allocations.length) {
        return `Vui lòng điền đủ các lô ở dòng ${i + 1}.`
      }

      const allocatedTotal = getAllocationSummary(detail)

      if (allocatedTotal !== quantity) {
        return `Dòng ${i + 1}: tổng số lượng phân bổ (${allocatedTotal}) phải bằng số lượng xuất (${quantity}).`
      }

      const grouped = {}

      for (const allocation of allocations) {
        const lotId = Number(allocation.lotId)
        grouped[lotId] =
          (grouped[lotId] || 0) + Number(allocation.quantity)
      }

      for (const [lotId, allocatedQuantity] of Object.entries(grouped)) {
        const lot = detail.lots.find(
          item => item.lotId === Number(lotId)
        )

        if (!lot) {
          return `Lô ${lotId} không khả dụng cho sản phẩm này.`
        }

        if (allocatedQuantity > lot.remainingQuantity) {
          return `Lô ${lotId} chỉ còn ${lot.remainingQuantity} sản phẩm.`
        }
      }
    }

    return ''
  }

  async function handleCreateExport(event) {
    event.preventDefault()

    setError('')
    setSuccess('')

    if (!recipient.trim()) {
      setError('Vui lòng nhập tên người nhận.')
      return
    }

    const validationError = validateDetails(details)

    if (validationError) {
      setError(validationError)
      return
    }

    const payload = {
      recipient: recipient.trim(),
      purpose: purpose.trim() || null,
      details: details.map(detail => ({
        productId: Number(detail.productId),
        quantity: Number(detail.quantity),
        allocations: detail.allocations.map(allocation => ({
          lotId: Number(allocation.lotId),
          quantity: Number(allocation.quantity),
        })),
      })),
    }

    setSubmitting(true)

    try {
const response = await apiFetch(EXPORT_API, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(payload),
})

      if (!response.ok) {
        throw new Error(await getErrorMessage(response))
      }

      const result = await response.json()

      setSuccess(
        result.message || 'Đã tạo phiếu xuất.'
      )

      setRecipient('')
      setPurpose('')
      setDetails([emptyDetail()])

      await loadInitialData()
    } catch (err) {
      setError(err.message || 'Không thể tạo phiếu xuất.')
    } finally {
      setSubmitting(false)
    }
  }
   async function openReceipt(receiptId) {
    setError('')
    setRetryDetails([])

    try {
const response = await apiFetch(`${EXPORT_API}/${receiptId}`)

      if (!response.ok) {
        throw new Error(await getErrorMessage(response))
      }

      const data = await response.json()
      setSelectedReceipt(data)
    } catch (err) {
      setError(err.message || 'Không thể tải chi tiết phiếu xuất.')
    }
  }

  function closeReceipt() {
    setSelectedReceipt(null)
    setRetryDetails([])
  }

  async function prepareRetry() {
    if (!selectedReceipt || selectedReceipt.status !== 'Pending') {
      return
    }

    const failedDetails = selectedReceipt.details.filter(
      detail => detail.status === 'Failed'
    )

    if (failedDetails.length === 0) {
      setError('Không có mục thất bại nào cần thử lại.')
      return
    }

    setRetryLoading(true)
    setError('')

    try {
      const rows = await Promise.all(
        failedDetails.map(async detail => {
          const lots = await loadLots(detail.productId)

          return {
            exportDetailId: detail.exportDetailId,
            productId: detail.productId,
            quantity: detail.quantity,
            lots,
            allocations: detail.allocations?.length
              ? detail.allocations.map(allocation => ({
                  lotId: String(allocation.lotId),
                  quantity: allocation.quantity,
                }))
              : [{ lotId: '', quantity: 0 }],
          }
        })
      )

      setRetryDetails(rows)
    } catch (err) {
      setError(err.message || 'Không thể tải lô hàng để thử lại.')
    } finally {
      setRetryLoading(false)
    }
  }

  function updateRetryDetail(detailId, field, value) {
    setRetryDetails(current =>
      current.map(detail =>
        detail.exportDetailId === detailId
          ? { ...detail, [field]: value }
          : detail
      )
    )
  }

  function updateRetryAllocation(detailId, index, field, value) {
    setRetryDetails(current =>
      current.map(detail => {
        if (detail.exportDetailId !== detailId) return detail

        return {
          ...detail,
          allocations: detail.allocations.map((allocation, i) =>
            i === index
              ? { ...allocation, [field]: value }
              : allocation
          ),
        }
      })
    )
  }

  function addRetryAllocation(detailId) {
    setRetryDetails(current =>
      current.map(detail =>
        detail.exportDetailId === detailId
          ? {
              ...detail,
              allocations: [
                ...detail.allocations,
                { lotId: '', quantity: 0 },
              ],
            }
          : detail
      )
    )
  }

  function removeRetryAllocation(detailId, index) {
    setRetryDetails(current =>
      current.map(detail => {
        if (detail.exportDetailId !== detailId) return detail

        return {
          ...detail,
          allocations: detail.allocations.filter(
            (_, i) => i !== index
          ),
        }
      })
    )
  }

  function validateRetryDetails() {
    for (const detail of retryDetails) {
      const quantity = Number(detail.quantity)

      if (!Number.isInteger(quantity) || quantity <= 0) {
        return `Số lượng không hợp lệ ở chi tiết ${detail.exportDetailId}.`
      }

      if (
        detail.allocations.length === 0 ||
        detail.allocations.some(
          allocation =>
            !allocation.lotId ||
            !Number.isInteger(Number(allocation.quantity)) ||
            Number(allocation.quantity) <= 0
        )
      ) {
        return `Vui lòng điền đủ các lô cho chi tiết ${detail.exportDetailId}.`
      }

      const total = detail.allocations.reduce(
        (sum, allocation) => sum + Number(allocation.quantity),
        0
      )

      if (total !== quantity) {
        return `Chi tiết ${detail.exportDetailId}: số lượng phân bổ (${total}) phải bằng số lượng xuất (${quantity}).`
      }

      const grouped = {}

      detail.allocations.forEach(allocation => {
        const lotId = Number(allocation.lotId)

        grouped[lotId] =
          (grouped[lotId] || 0) + Number(allocation.quantity)
      })

      for (const [lotId, allocatedQuantity] of Object.entries(grouped)) {
        const lot = detail.lots.find(
          item => item.lotId === Number(lotId)
        )

        if (!lot) {
          return `Lô ${lotId} không khả dụng cho chi tiết ${detail.exportDetailId}.`
        }

        if (allocatedQuantity > lot.remainingQuantity) {
          return `Lô ${lotId} chỉ còn ${lot.remainingQuantity} sản phẩm.`
        }
      }
    }

    return ''
  }

  async function handleRetry() {
    if (!selectedReceipt) return

    const validationError = validateRetryDetails()

    if (validationError) {
      setError(validationError)
      return
    }

    setProcessing(true)
    setError('')
    setSuccess('')

    const payload = {
      details: retryDetails.map(detail => ({
        exportDetailId: detail.exportDetailId,
        quantity: Number(detail.quantity),
        allocations: detail.allocations.map(allocation => ({
          lotId: Number(allocation.lotId),
          quantity: Number(allocation.quantity),
        })),
      })),
    }

    try {
const response = await apiFetch(
  `${EXPORT_API}/${selectedReceipt.exportReceiptId}/retry`,
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  }
)

      if (!response.ok) {
        throw new Error(await getErrorMessage(response))
      }

      const result = await response.json()

      setSuccess(result.message || 'Đã xử lý yêu cầu thử lại.')

      await loadInitialData()
      await openReceipt(selectedReceipt.exportReceiptId)
      setRetryDetails([])
    } catch (err) {
      setError(err.message || 'Không thể thử xuất lại.')
    } finally {
      setProcessing(false)
    }
  }

  async function handleRollback() {
    if (!selectedReceipt) return

    const confirmed = window.confirm(
      `Bạn có chắc muốn hoàn tác phiếu xuất ${selectedReceipt.receiptCode}?`
    )

    if (!confirmed) return

    setProcessing(true)
    setError('')
    setSuccess('')

    try {
const response = await apiFetch(
  `${EXPORT_API}/${selectedReceipt.exportReceiptId}/rollback`,
  {
    method: 'POST',
  }
)

      if (!response.ok) {
        throw new Error(await getErrorMessage(response))
      }

      const result = await response.json()

      setSuccess(result.message || 'Đã hoàn tác phiếu xuất.')

      await loadInitialData()
      await openReceipt(selectedReceipt.exportReceiptId)
    } catch (err) {
      setError(err.message || 'Không thể hoàn tác phiếu xuất.')
    } finally {
      setProcessing(false)
    }
  }

  function getProductName(productId) {
    const product = products.find(
      item => item.productId === productId
    )

    return product
      ? `${product.productCode} - ${product.productName}`
      : `Sản phẩm #${productId}`
  }

function renderAllocationEditor(detail, isRetry = false) {
  const allocations = detail.allocations || []

  const updateAllocationHandler = isRetry
    ? updateRetryAllocation
    : updateAllocation

  const addAllocationHandler = isRetry
    ? addRetryAllocation
    : addAllocation

  const removeAllocationHandler = isRetry
    ? removeRetryAllocation
    : removeAllocation

  return (
    <div className="mt-3">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <strong className="small">Phân bổ lô hàng</strong>

        <button
          type="button"
          className="btn btn-sm btn-outline-primary"
          onClick={() =>
            addAllocationHandler(
              isRetry ? detail.exportDetailId : detail.key
            )
          }
        >
          <i className="bi bi-plus-lg me-1"></i>
          Thêm lô
        </button>
      </div>

      {allocations.map((allocation, index) => {
        const lot = detail.lots.find(
          item => item.lotId === Number(allocation.lotId)
        )

        const detailKey = isRetry
          ? detail.exportDetailId
          : detail.key

        return (
          <div
            className="row g-2 align-items-center mb-2"
            key={`${detailKey}-${index}`}
          >
            <div className="col-md-6">
              <select
                className="form-select form-select-sm"
                value={allocation.lotId}
                onChange={event =>
                  updateAllocationHandler(
                    detailKey,
                    index,
                    'lotId',
                    event.target.value
                  )
                }
              >
                <option value="">Chọn lô</option>

                {detail.lots.map(item => (
                  <option
                    key={item.lotId}
                    value={item.lotId}
                  >
                    Lot #{item.lotId} — Remaining:{' '}
                    {formatNumber(item.remainingQuantity)}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-4">
              <input
                type="number"
                min="1"
                className="form-control form-control-sm"
                placeholder="Số lượng"
                value={allocation.quantity}
                onChange={event =>
                  updateAllocationHandler(
                    detailKey,
                    index,
                    'quantity',
                    event.target.value
                  )
                }
              />

              {lot && (
                <small className="text-muted">
                  Available: {formatNumber(lot.remainingQuantity)}
                </small>
              )}
            </div>

            <div className="col-md-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-danger w-100"
                disabled={allocations.length === 1}
                onClick={() =>
                  removeAllocationHandler(detailKey, index)
                }
                title="Xóa phân bổ"
              >
                <i className="bi bi-trash"></i>
              </button>
            </div>
          </div>
        )
      })}

      <div className="text-end small text-muted">
        Allocated:{' '}
        <strong>
          {formatNumber(
            allocations.reduce(
              (sum, item) => sum + Number(item.quantity || 0),
              0
            )
          )}
        </strong>
        {' / '}
        {formatNumber(detail.quantity)}
      </div>
    </div>
  )
}

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h4 className="mb-1">Quản lý xuất kho</h4>
          <p className="text-secondary mb-0">
            Tạo phiếu xuất và quản lý hàng xuất kho.
          </p>
        </div>

        <button
          className="btn btn-outline-secondary"
          onClick={loadInitialData}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-1"></i>
          Làm mới
        </button>
      </div>

      {error && (
        <div className="alert alert-danger alert-dismissible">
          <i className="bi bi-exclamation-circle me-2"></i>
          {error}
          <button
            type="button"
            className="btn-close"
            onClick={() => setError('')}
          ></button>
        </div>
      )}

      {success && (
        <div className="alert alert-success alert-dismissible">
          <i className="bi bi-check-circle me-2"></i>
          {success}
          <button
            type="button"
            className="btn-close"
            onClick={() => setSuccess('')}
          ></button>
        </div>
      )}

      {/* Create Export */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-header bg-white py-3">
          <h6 className="fw-bold mb-0">
            <i className="bi bi-box-arrow-up me-2"></i>
            Tạo phiếu xuất
          </h6>
        </div>

        <div className="card-body">
          <form onSubmit={handleCreateExport}>
            <div className="row g-3 mb-4">
              <div className="col-md-6">
                <label className="form-label">
                  Người nhận <span className="text-danger">*</span>
                </label>

                <input
                  type="text"
                  className="form-control"
                  value={recipient}
                  onChange={event => setRecipient(event.target.value)}
                  placeholder="Nhập tên người nhận"
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Mục đích</label>

                <input
                  type="text"
                  className="form-control"
                  value={purpose}
                  onChange={event => setPurpose(event.target.value)}
                  placeholder="Nhập mục đích xuất kho"
                />
              </div>
            </div>

            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="fw-bold mb-0">Chi tiết xuất kho</h6>

              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={addDetail}
              >
                <i className="bi bi-plus-lg me-1"></i>
                Thêm sản phẩm
              </button>
            </div>

            {details.map((detail, index) => (
              <div
                className="border rounded p-3 mb-3"
                key={detail.key}
              >
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <strong>Sản phẩm #{index + 1}</strong>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    disabled={details.length === 1}
                    onClick={() => removeDetail(detail.key)}
                  >
                    <i className="bi bi-trash me-1"></i>
                    Xóa
                  </button>
                </div>

                <div className="row g-3">
                  <div className="col-md-8">
                    <label className="form-label">Sản phẩm</label>

                    <select
                      className="form-select"
                      value={detail.productId}
                      onChange={event =>
                        handleProductChange(
                          detail.key,
                          event.target.value
                        )
                      }
                      required
                    >
                      <option value="">Chọn sản phẩm</option>

                      {products.map(product => (
                        <option
                          key={product.productId}
                          value={product.productId}
                        >
                          {product.productCode} - {product.productName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-md-4">
                    <label className="form-label">
                      Số lượng xuất
                    </label>

                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      value={detail.quantity}
                      onChange={event =>
                        updateDetail(
                          detail.key,
                          'quantity',
                          event.target.value
                        )
                      }
                      required
                    />
                  </div>
                </div>

                {detail.productId && (
                  <>
                    <hr />

                    {detail.lots.length === 0 ? (
                      <div className="alert alert-warning mb-0">
                        Sản phẩm này chưa có lô khả dụng.
                      </div>
                    ) : (
                      <>
                        <div className="small text-secondary mb-2">
                          Hãy chọn lô thủ công; hệ thống không tự phân bổ hàng.
                        </div>

                        {renderAllocationEditor(detail)}
                      </>
                    )}
                  </>
                )}
              </div>
            ))}

            <div className="d-flex justify-content-end">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || loading}
              >
                {submitting ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2"></span>
                    Đang xử lý...
                  </>
                ) : (
                  <>
                    <i className="bi bi-check-lg me-1"></i>
                    Tạo phiếu xuất
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Export History */}
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <h6 className="fw-bold mb-0">
            Lịch sử xuất kho ({receipts.length})
          </h6>
        </div>

        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover table-bordered align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Mã phiếu</th>
                  <th>Người nhận</th>
                  <th>Mục đích</th>
                  <th>Chi tiết</th>
                  <th>Trạng thái</th>
                  <th>Ngày tạo</th>
                  <th>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4">
                      Đang tải...
                    </td>
                  </tr>
                ) : receipts.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center text-muted py-4">
                      Chưa có phiếu xuất nào.
                    </td>
                  </tr>
                ) : (
                  receipts.map(receipt => (
                    <tr key={receipt.exportReceiptId}>
                      <td className="fw-semibold">
                        {receipt.receiptCode}
                      </td>

                      <td>{receipt.recipient}</td>
                      <td>{receipt.purpose || '-'}</td>
                      <td>{receipt.details?.length || 0}</td>
                      <td>{getStatusBadge(receipt.status)}</td>
                      <td>{formatDate(receipt.createdAt)}</td>

                      <td>
                        <button
                          className="btn btn-sm btn-outline-primary"
                          onClick={() =>
                            openReceipt(receipt.exportReceiptId)
                          }
                        >
                          <i className="bi bi-eye me-1"></i>
                          Chi tiết
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Receipt Details Modal */}
      {selectedReceipt && (
        <div
          className="modal show d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
        >
          <div className="modal-dialog modal-xl modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header">
                <div>
                  <h5 className="modal-title fw-bold">
                    Chi tiết phiếu xuất
                  </h5>
                  <small className="text-muted">
                    {selectedReceipt.receiptCode}
                  </small>
                </div>

                <button
                  type="button"
                  className="btn-close"
                  onClick={closeReceipt}
                ></button>
              </div>

              <div className="modal-body">
                <div className="row g-3 mb-4">
                  <div className="col-md-6">
                    <strong>Người nhận:</strong>{' '}
                    {selectedReceipt.recipient}
                  </div>

                  <div className="col-md-6">
                    <strong>Mục đích:</strong>{' '}
                    {selectedReceipt.purpose || '-'}
                  </div>

                  <div className="col-md-6">
                    <strong>Trạng thái:</strong>{' '}
                    {getStatusBadge(selectedReceipt.status)}
                  </div>

                  <div className="col-md-6">
                    <strong>Ngày tạo:</strong>{' '}
                    {formatDate(selectedReceipt.createdAt)}
                  </div>
                </div>

                <h6 className="fw-bold mb-3">Sản phẩm</h6>

                <div className="table-responsive">
                  <table className="table table-bordered align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Mã chi tiết</th>
                        <th>Sản phẩm</th>
                        <th>Số lượng</th>
                        <th>Trạng thái</th>
                        <th>Phân bổ lô hàng</th>
                      </tr>
                    </thead>

                    <tbody>
                      {selectedReceipt.details.map(detail => (
                        <tr key={detail.exportDetailId}>
                          <td>{detail.exportDetailId}</td>
                          <td>{getProductName(detail.productId)}</td>
                          <td>{formatNumber(detail.quantity)}</td>
                          <td>{getStatusBadge(detail.status)}</td>
                          <td>
                            {detail.allocations?.length > 0 ? (
                              detail.allocations.map((allocation, index) => (
                                <div key={index} className="small">
                                  Lot #{allocation.lotId}:{' '}
                                  {formatNumber(allocation.quantity)} units
                                </div>
                              ))
                            ) : (
                              <span className="text-muted">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {selectedReceipt.status === 'Pending' && (
                  <div className="border rounded p-3 mt-4">
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <h6 className="fw-bold mb-0">
                        Thử lại mục lỗi
                      </h6>

                      <button
                        className="btn btn-sm btn-outline-primary"
                        onClick={prepareRetry}
                        disabled={retryLoading || processing}
                      >
                        {retryLoading ? 'Đang tải...' : 'Điều chỉnh mục cần thử lại'}
                      </button>
                    </div>

                    {retryDetails.map(detail => (
                      <div
                        className="border rounded p-3 mb-3"
                        key={detail.exportDetailId}
                      >
                        <div className="fw-semibold mb-2">
                          Detail #{detail.exportDetailId} —{' '}
                          {getProductName(detail.productId)}
                        </div>

                        <div className="row g-3">
                          <div className="col-md-4">
                            <label className="form-label">
                              Số lượng xuất mới
                            </label>

                            <input
                              type="number"
                              min="1"
                              className="form-control"
                              value={detail.quantity}
                              onChange={event =>
                                updateRetryDetail(
                                  detail.exportDetailId,
                                  'quantity',
                                  event.target.value
                                )
                              }
                            />
                          </div>
                        </div>

                        {renderAllocationEditor(detail, true)}
                      </div>
                    ))}

                    {retryDetails.length > 0 && (
                      <div className="d-flex justify-content-end">
                        <button
                          className="btn btn-warning"
                          onClick={handleRetry}
                          disabled={processing}
                        >
                          {processing ? 'Đang xử lý...' : 'Thử xuất lại'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="modal-footer">
                {['Pending', 'Completed'].includes(
                  selectedReceipt.status
                ) && (
                  <button
                    className="btn btn-danger"
                    onClick={handleRollback}
                    disabled={processing}
                  >
                    <i className="bi bi-arrow-counterclockwise me-1"></i>
                    Hoàn tác xuất kho
                  </button>
                )}

                <button
                  className="btn btn-secondary"
                  onClick={closeReceipt}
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

export default Exports