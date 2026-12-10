namespace InventoryService.Models
{
    public class InventoryLotAllocation
    {
        public int AllocationId { get; set; }

        public int LotId { get; set; }

        public int ExportDetailId { get; set; }

        public int Quantity { get; set; }

        public DateTime CreatedAt { get; set; }

        public InventoryLot? InventoryLot { get; set; }
    }
}
