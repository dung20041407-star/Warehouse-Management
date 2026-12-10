namespace WarehouseTransactionService.DTOs
{
    public class ImportStockRequest
    {
        public List<ImportStockDetailRequest> Details { get; set; } = new();
    }

    public class ImportStockDetailRequest
    {
        public int ProductId { get; set; }
        public int ImportReceiptId { get; set; }
        public int ImportDetailId { get; set; }
        public int Quantity { get; set; }
        public decimal UnitCost { get; set; }
    }
}