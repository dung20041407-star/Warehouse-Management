namespace InventoryService.DTOs
{
    public class ImportStockDto
    {
        public int ProductId { get; set; }

        public int ImportReceiptId { get; set; }

        public int ImportDetailId { get; set; }

        public int Quantity { get; set; }

        public decimal UnitCost { get; set; }
    }
}
