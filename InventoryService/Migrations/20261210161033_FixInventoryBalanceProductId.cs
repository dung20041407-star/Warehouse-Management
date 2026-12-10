using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace InventoryService.Migrations
{
    public partial class FixInventoryBalanceProductId : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Database schema was corrected manually.
            // ProductId is already configured as a non-IDENTITY column.
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // No database changes to reverse.
        }
    }
}