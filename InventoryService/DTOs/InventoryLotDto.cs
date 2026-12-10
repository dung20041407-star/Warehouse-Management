namespace InventoryService.DTOs
{
    public class InventoryLotDto
    {
        public int LotId { get; set; }

        public int ProductId { get; set; }

        public int ImportReceiptId { get; set; }

        public int ImportDetailId { get; set; }

        public int Quantity { get; set; }

        public int RemainingQuantity { get; set; }

        public decimal UnitCost { get; set; }

        public DateTime CreatedAt { get; set; }
    }
}
