
import { useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../services/api'

const INVENTORY_API = '/api/Inventory'
const PRODUCT_API = '/api/Products'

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

function formatDate(value) {
  if (!value) return '-'

  return new Date(value).toLocaleString('vi-VN')
}

function formatCurrency(value) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(value || 0)
}

function Inventory() {
  const [inventory, setInventory] = useState([])
  const [products, setProducts] = useState([])
  const [transactions, setTransactions] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  // Lots modal
  const [showLots, setShowLots] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [lots, setLots] = useState([])
  const [loadingLots, setLoadingLots] = useState(false)
  const [lotsError, setLotsError] = useState('')

  // Fetch inventory, products and transactions
  const fetchInventoryData = async () => {
    try {
      setError('')

const [inventoryResponse, productsResponse, transactionsResponse] =
  await Promise.all([
    apiFetch(INVENTORY_API),
    apiFetch(PRODUCT_API),
    apiFetch(`${INVENTORY_API}/transactions`),
  ])

      if (!inventoryResponse.ok) {
        throw new Error(await getErrorMessage(inventoryResponse))
      }

      if (!productsResponse.ok) {
        throw new Error(await getErrorMessage(productsResponse))
      }

      if (!transactionsResponse.ok) {
        throw new Error(await getErrorMessage(transactionsResponse))
      }

      const [inventoryData, productsData, transactionsData] =
        await Promise.all([
          inventoryResponse.json(),
          productsResponse.json(),
          transactionsResponse.json(),
        ])

      setInventory(inventoryData)
      setProducts(productsData)
      setTransactions(transactionsData)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchInventoryData()
  }, [])

  // Product lookup
  const getProduct = (productId) => {
    return products.find(
      (product) => product.productId === productId
    )
  }

  // Search inventory
  const filteredInventory = useMemo(() => {
    return inventory.filter((item) => {
      const product = products.find(
        (p) => p.productId === item.productId
      )

      const keyword = search.toLowerCase()

      return (
        String(item.productId).includes(keyword) ||
        (product?.productCode || '').toLowerCase().includes(keyword) ||
        (product?.productName || '').toLowerCase().includes(keyword)
      )
    })
  }, [inventory, products, search])

  // Summary
  const totalProducts = inventory.length

  const totalQuantity = inventory.reduce(
    (total, item) => total + item.quantity,
    0
  )

  const totalLots = lots.length

  // Open lots modal
  const handleViewLots = async (item) => {
    const product = getProduct(item.productId)

    setSelectedProduct({
      ...item,
      productCode: product?.productCode || `Sản phẩm #${item.productId}`,
      productName: product?.productName || 'Sản phẩm không xác định',
    })

    setShowLots(true)
    setLots([])
    setLotsError('')
    setLoadingLots(true)

    try {
const response = await apiFetch(
  `${INVENTORY_API}/${item.productId}/lots`
)

      if (!response.ok) {
        throw new Error(await getErrorMessage(response))
      }

      const data = await response.json()
      setLots(data)
    } catch (err) {
      setLotsError(err.message)
    } finally {
      setLoadingLots(false)
    }
  }

  const handleCloseLots = () => {
    setShowLots(false)
    setSelectedProduct(null)
    setLots([])
    setLotsError('')
  }

  // Transaction product lookup
  const getTransactionProductName = (productId) => {
    const product = getProduct(productId)

    return product
      ? `${product.productCode} - ${product.productName}`
      : `Sản phẩm #${productId}`
  }

  // Transaction type display
  const getTransactionType = (type) => {
    switch (type) {
      case 'Import':
        return {
          label: 'Nhập kho',
          className: 'bg-success',
        }

      case 'Export':
        return {
          label: 'Xuất kho',
          className: 'bg-danger',
        }

      case 'ExportReversal':
        return {
          label: 'Hoàn tác xuất kho',
          className: 'bg-warning text-dark',
        }

      default:
        return {
          label: type,
          className: 'bg-secondary',
        }
    }
  }

  return (
    <div>
      {/* Page header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h4 className="fw-bold mb-1">Tồn kho</h4>
          <p className="text-secondary mb-0">
            Theo dõi số lượng hàng và các lô trong kho
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={fetchInventoryData}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2"></i>
          Làm mới
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">
          Không thể tải dữ liệu kho: {error}
          <button
            className="btn btn-sm btn-outline-danger ms-3"
            onClick={fetchInventoryData}
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Summary cards */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-secondary mb-2">
                Mặt hàng trong kho
              </div>
              <h3 className="fw-bold mb-0">
                {totalProducts}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-secondary mb-2">
                Tổng số lượng tồn
              </div>
              <h3 className="fw-bold mb-0">
                {totalQuantity.toLocaleString('vi-VN')}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-secondary mb-2">
                Tổng giao dịch
              </div>
              <h3 className="fw-bold mb-0">
                {transactions.length}
              </h3>
            </div>
          </div>
        </div>
      </div>

      {/* Inventory table */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0">
              Danh sách tồn kho ({filteredInventory.length})
            </h6>

            <input
              type="text"
              className="form-control"
              placeholder="Tìm theo mã hoặc tên sản phẩm..."
              style={{ width: '300px' }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary"></div>
              <p className="text-secondary mt-2">
                Đang tải dữ liệu kho...
              </p>
            </div>
          ) : !error && (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Mã sản phẩm</th>
                    <th>Tên sản phẩm</th>
                    <th className="text-center">Số lượng</th>
                    <th>Cập nhật lần cuối</th>
                    <th className="text-center">Thao tác</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredInventory.length === 0 ? (
                    <tr>
                      <td
                        colSpan="5"
                        className="text-center text-secondary py-4"
                      >
                        Chưa có dữ liệu tồn kho
                      </td>
                    </tr>
                  ) : (
                    filteredInventory.map((item) => {
                      const product = getProduct(item.productId)

                      return (
                        <tr key={item.productId}>
                          <td className="fw-semibold">
                            {product?.productCode ||
                              `Sản phẩm #${item.productId}`}
                          </td>

                          <td>
                            {product?.productName || 'Sản phẩm không xác định'}
                          </td>

                          <td className="text-center fw-semibold">
                            {item.quantity.toLocaleString('vi-VN')}
                          </td>

                          <td>
                            {formatDate(item.updatedAt)}
                          </td>

                          <td className="text-center">
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleViewLots(item)}
                            >
                              <i className="bi bi-boxes me-1"></i>
                              Xem các lô
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Transaction history */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <h6 className="fw-bold mb-3">
            Lịch sử giao dịch ({transactions.length})
          </h6>

          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border spinner-border-sm text-primary"></div>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Mã giao dịch</th>
                    <th>Sản phẩm</th>
                    <th>Loại</th>
                    <th className="text-center">Thay đổi số lượng</th>
                    <th>Mã tham chiếu</th>
                    <th>Ngày tạo</th>
                  </tr>
                </thead>

                <tbody>
                  {transactions.length === 0 ? (
                    <tr>
                      <td
                        colSpan="6"
                        className="text-center text-secondary py-4"
                      >
                        Chưa có giao dịch
                      </td>
                    </tr>
                  ) : (
                    transactions.map((transaction) => {
                      const type = getTransactionType(
                        transaction.transactionType
                      )

                      const quantity = transaction.quantityChange

                      return (
                        <tr
                          key={transaction.transactionId}
                        >
                          <td>
                            {transaction.transactionId}
                          </td>

                          <td>
                            {getTransactionProductName(
                              transaction.productId
                            )}
                          </td>

                          <td>
                            <span className={`badge ${type.className}`}>
                              {type.label}
                            </span>
                          </td>

                          <td className={`text-center fw-semibold ${
                            quantity > 0
                              ? 'text-success'
                              : 'text-danger'
                          }`}>
                            {quantity > 0 ? '+' : ''}
                            {quantity}
                          </td>

                          <td>{transaction.referenceId || '-'}</td>

                          <td>
                            {formatDate(transaction.createdAt)}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Inventory lots modal */}
      {showLots && (
        <>
          <div
            className="modal fade show d-block"
            tabIndex="-1"
            role="dialog"
          >
            <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
              <div className="modal-content border-0 shadow">
                <div className="modal-header">
                  <div>
                    <h5 className="modal-title fw-bold">
                      Các lô hàng
                    </h5>

                    {selectedProduct && (
                      <p className="text-secondary mb-0 mt-1">
                        {selectedProduct.productCode} -{' '}
                        {selectedProduct.productName}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn-close"
                    onClick={handleCloseLots}
                  ></button>
                </div>

                <div className="modal-body">
                  {selectedProduct && (
                    <div className="alert alert-light border">
                      <div className="d-flex justify-content-between">
                        <span>Số lượng tồn hiện tại</span>
                        <strong>
                          {selectedProduct.quantity.toLocaleString('vi-VN')}
                        </strong>
                      </div>
                    </div>
                  )}

                  {loadingLots ? (
                    <div className="text-center py-5">
                      <div className="spinner-border text-primary"></div>
                      <p className="text-secondary mt-2">
                        Đang tải các lô...
                      </p>
                    </div>
                  ) : lotsError ? (
                    <div className="alert alert-danger">
                      Không thể tải lô hàng: {lotsError}
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-hover align-middle">
                        <thead className="table-light">
                          <tr>
                            <th>Mã lô</th>
                            <th>Mã phiếu nhập</th>
                            <th>Mã chi tiết nhập</th>
                            <th className="text-center">Số lượng ban đầu</th>
                            <th className="text-center">Số lượng còn lại</th>
                            <th>Đơn giá</th>
                            <th>Ngày tạo</th>
                          </tr>
                        </thead>

                        <tbody>
                          {lots.length === 0 ? (
                            <tr>
                              <td
                                colSpan="7"
                                className="text-center text-secondary py-4"
                              >
                                Chưa có lô hàng
                              </td>
                            </tr>
                          ) : (
                            lots.map((lot) => (
                              <tr key={lot.lotId}>
                                <td className="fw-semibold">
                                  {lot.lotId}
                                </td>

                                <td>{lot.importReceiptId}</td>

                                <td>{lot.importDetailId}</td>

                                <td className="text-center">
                                  {lot.quantity}
                                </td>

                                <td className="text-center fw-semibold">
                                  {lot.remainingQuantity}
                                </td>

                                <td>
                                  {formatCurrency(lot.unitCost)}
                                </td>

                                <td>
                                  {formatDate(lot.createdAt)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="modal-footer">
                  <button
                    className="btn btn-secondary"
                    onClick={handleCloseLots}
                  >
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="modal-backdrop fade show"></div>
        </>
      )}
    </div>
  )
}

export default Inventory