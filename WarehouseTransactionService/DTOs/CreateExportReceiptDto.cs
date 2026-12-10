namespace WarehouseTransactionService.DTOs
{
    public class CreateExportReceiptDto
    {
        public string Recipient { get; set; } = string.Empty;
        public string? Purpose { get; set; }

        public List<CreateExportDetailDto> Details { get; set; } = new();
    }
}
