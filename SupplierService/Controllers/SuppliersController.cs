using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SupplierService.Data;
using SupplierService.Models;
using SupplierService.DTOs;
using Microsoft.AspNetCore.Authorization;
namespace SupplierService.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class SuppliersController : ControllerBase
    {
        private readonly SupplierDbContext _context;

        public SuppliersController(SupplierDbContext context)
        {
            _context = context;
        }

        // GET: api/Suppliers
        [HttpGet]
        public async Task<IActionResult> GetSuppliers()
        {
            var suppliers = await _context.Suppliers.ToListAsync();

            return Ok(suppliers);
        }

        // GET: api/Suppliers/1
        [HttpGet("{id}")]
        public async Task<IActionResult> GetSupplierById(int id)
        {
            var supplier = await _context.Suppliers.FindAsync(id);

            if (supplier == null)
            {
                return NotFound("Supplier not found.");
            }

            return Ok(supplier);
        }

        // POST: api/Suppliers
        [HttpPost]
        public async Task<IActionResult> CreateSupplier(CreateSupplierDto dto)
        {
            // Check duplicate SupplierCode
            var exists = await _context.Suppliers
                .AnyAsync(s => s.SupplierCode == dto.SupplierCode);

            if (exists)
            {
                return Conflict("SupplierCode already exists.");
            }

            var supplier = new Supplier
            {
                SupplierCode = dto.SupplierCode,
                SupplierName = dto.SupplierName,
                ContactPerson = dto.ContactPerson,
                Phone = dto.Phone,
                Email = dto.Email,
                Address = dto.Address,
                Status = "Active",
                CreatedAt = DateTime.Now,
                UpdatedAt = null
            };

            _context.Suppliers.Add(supplier);

            await _context.SaveChangesAsync();

            return StatusCode(201, supplier);
        }

        // PUT: api/Suppliers/1
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateSupplier(
            int id, UpdateSupplierDto dto)
        {
            var supplier = await _context.Suppliers.FindAsync(id);

            if (supplier == null)
            {
                return NotFound("Supplier not found.");
            }

            var exists = await _context.Suppliers
                .AnyAsync(s => s.SupplierCode == dto.SupplierCode
                            && s.SupplierId != id);

            if (exists)
            {
                return Conflict("SupplierCode already exists.");
            }

            supplier.SupplierCode = dto.SupplierCode;
            supplier.SupplierName = dto.SupplierName;
            supplier.ContactPerson = dto.ContactPerson;
            supplier.Phone = dto.Phone;
            supplier.Email = dto.Email;
            supplier.Address = dto.Address;
            supplier.UpdatedAt = DateTime.Now;

            await _context.SaveChangesAsync();

            return Ok(supplier);
        }

        // PUT: api/Suppliers/1/status
        [HttpPut("{id}/status")]
        public async Task<IActionResult> UpdateSupplierStatus(
            int id, UpdateSupplierStatusDto dto)
        {
            var supplier = await _context.Suppliers.FindAsync(id);

            if (supplier == null)
            {
                return NotFound("Supplier not found.");
            }

            if (dto.Status != "Active" && dto.Status != "Inactive")
            {
                return BadRequest("Status must be Active or Inactive.");
            }

            supplier.Status = dto.Status;
            supplier.UpdatedAt = DateTime.Now;

            await _context.SaveChangesAsync();

            return Ok(supplier);
        }
    }
}
