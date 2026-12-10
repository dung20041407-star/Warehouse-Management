using Microsoft.EntityFrameworkCore;
using InventoryService.Models;

namespace InventoryService.Data
{
    public class InventoryDbContext : DbContext
    {
        public InventoryDbContext(DbContextOptions<InventoryDbContext> options)
            : base(options)
        {
        }

        public DbSet<InventoryBalance> InventoryBalances { get; set; }

        public DbSet<StockTransaction> StockTransactions { get; set; }

        public DbSet<InventoryLot> InventoryLots { get; set; }

        public DbSet<InventoryLotAllocation> InventoryLotAllocations { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // InventoryBalance: ProductId comes from ProductService.
            modelBuilder.Entity<InventoryBalance>()
                .HasKey(i => i.ProductId);

            modelBuilder.Entity<InventoryBalance>()
                .Property(i => i.ProductId)
                .ValueGeneratedNever();

            // StockTransaction
            modelBuilder.Entity<StockTransaction>()
                .HasKey(s => s.TransactionId);

            // InventoryLot
            modelBuilder.Entity<InventoryLot>()
                .HasKey(l => l.LotId);

            modelBuilder.Entity<InventoryLot>()
                .Property(l => l.UnitCost)
                .HasPrecision(18, 2);

            // InventoryLotAllocation
            modelBuilder.Entity<InventoryLotAllocation>()
                .HasKey(a => a.AllocationId);

            modelBuilder.Entity<InventoryLotAllocation>()
                .HasOne(a => a.InventoryLot)
                .WithMany()
                .HasForeignKey(a => a.LotId);
        }
    }
}
