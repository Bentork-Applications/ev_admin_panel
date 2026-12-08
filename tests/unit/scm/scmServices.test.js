import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { inventoryService } from '../../../src/services/inventoryService.js';
import { procurementService } from '../../../src/services/procurementService.js';
import { productService } from '../../../src/services/productService.js';
import { orderService } from '../../../src/services/orderService.js';
import { apiClient } from '../../../src/services/apiClient.js';

describe('SCM Services API Integration Unit Tests', () => {
  let capturedCalls = [];

  beforeEach(() => {
    capturedCalls = [];
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('userRole', 'SCM_ADMIN');

    apiClient.get = async (url) => {
      capturedCalls.push({ method: 'GET', url });
      return { success: true, url };
    };
    apiClient.post = async (url, data) => {
      capturedCalls.push({ method: 'POST', url, data });
      return { success: true, url, data };
    };
    apiClient.put = async (url, data) => {
      capturedCalls.push({ method: 'PUT', url, data });
      return { success: true, url, data };
    };
    apiClient.delete = async (url) => {
      capturedCalls.push({ method: 'DELETE', url });
      return { success: true, url };
    };
  });

  describe('inventoryService - Material Inward, Outward & Real-time Stock', () => {
    it('fetches all Material IN receipts via GET /admin/inventory/material-in', async () => {
      await inventoryService.getAllMaterialIn();
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/admin/inventory/material-in');
    });

    it('submits Material IN receipt via POST /admin/inventory/material-in', async () => {
      const payload = {
        purchaseOrderId: 101,
        vendorInvoiceNumber: 'INV-999',
        items: [{ poItemId: 1, receivedQuantity: 10 }]
      };
      await inventoryService.processMaterialIn(payload);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/admin/inventory/material-in');
      assert.strictEqual(capturedCalls[0].data.purchaseOrderId, 101);
      assert.strictEqual(capturedCalls[0].data.items.length, 1);
    });

    it('fetches all Material OUT issuances via GET /admin/inventory/material-out', async () => {
      await inventoryService.getAllMaterialOut();
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/admin/inventory/material-out');
    });

    it('submits Material OUT issuance via POST /admin/inventory/material-out', async () => {
      const payload = {
        productId: 5,
        quantity: 2,
        purpose: 'Production Line 1',
        issuedTo: 'Assembly Tech'
      };
      await inventoryService.processMaterialOut(payload);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/admin/inventory/material-out');
      assert.strictEqual(capturedCalls[0].data.productId, 5);
      assert.strictEqual(capturedCalls[0].data.quantity, 2);
    });

    it('fetches overall stock via GET /admin/inventory/stock', async () => {
      await inventoryService.getAllStock();
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/admin/inventory/stock');
    });

    it('fetches stock for specific product via GET /admin/inventory/stock/{productId}', async () => {
      await inventoryService.getStockOverview(42);
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/admin/inventory/stock/42');
    });

    it('looks up product by barcode via GET /admin/inventory/products/lookup?code={barcode}', async () => {
      await inventoryService.lookupProductByBarcode('BAT-2026-X1');
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/admin/inventory/products/lookup?code=BAT-2026-X1');
    });
  });

  describe('procurementService - Vendors & Purchase Orders', () => {
    it('fetches all active vendors via GET /admin/procurement/vendors', async () => {
      await procurementService.getAllVendors();
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/admin/procurement/vendors');
    });

    it('fetches vendor by ID via GET /admin/procurement/vendors/{id}', async () => {
      await procurementService.getVendorById(12);
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/admin/procurement/vendors/12');
    });

    it('creates new vendor via POST /admin/procurement/vendors', async () => {
      const vendorData = {
        name: 'Lithium Power Ltd',
        gstNumber: '27AABCL1234D1Z5',
        contactPerson: 'Rajesh Kumar',
        email: 'rajesh@lithiumpower.in'
      };
      await procurementService.createVendor(vendorData);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/admin/procurement/vendors');
      assert.strictEqual(capturedCalls[0].data.name, 'Lithium Power Ltd');
    });

    it('fetches all purchase orders via GET /admin/procurement/purchase-orders', async () => {
      await procurementService.getAllPurchaseOrders();
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/admin/procurement/purchase-orders');
    });

    it('fetches purchase order by ID via GET /admin/procurement/purchase-orders/{id}', async () => {
      await procurementService.getPurchaseOrderById(88);
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/admin/procurement/purchase-orders/88');
    });

    it('fetches purchase orders by vendor via GET /admin/procurement/purchase-orders/vendor/{vendorId}', async () => {
      await procurementService.getPurchaseOrdersByVendorId(12);
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/admin/procurement/purchase-orders/vendor/12');
    });

    it('creates new purchase order via POST /admin/procurement/purchase-orders', async () => {
      const poData = {
        vendorId: 12,
        expectedDeliveryDate: '2026-12-01',
        items: [{ productId: 5, quantity: 50 }]
      };
      await procurementService.createPurchaseOrder(poData);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/admin/procurement/purchase-orders');
      assert.strictEqual(capturedCalls[0].data.vendorId, 12);
    });

    it('approves purchase order via PUT /admin/procurement/purchase-orders/{id}/approve', async () => {
      await procurementService.approvePurchaseOrder(88);
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/admin/procurement/purchase-orders/88/approve');
    });
  });

  describe('productService - Catalog & Inventory Product Management', () => {
    it('fetches active products via fallback endpoints', async () => {
      apiClient.get = async (url) => {
        if (url === '/products/active') return [{ id: 1, name: 'Pack 48V' }];
        return [];
      };
      const prods = await productService.getActiveProducts();
      assert.strictEqual(prods.length, 1);
      assert.strictEqual(prods[0].name, 'Pack 48V');
    });

    it('creates product in catalog via POST /products/admin/create', async () => {
      const prodData = {
        name: 'Bentork High-Capacity 60V',
        category: 'EV Battery',
        brand: 'Bentork'
      };
      await productService.createProduct(prodData);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/products/admin/create');
      assert.strictEqual(capturedCalls[0].data.name, 'Bentork High-Capacity 60V');
    });

    it('updates product via PUT /products/admin/update/{id}', async () => {
      await productService.updateProduct(9, { name: 'Updated Pack' });
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/products/admin/update/9');
    });
  });

  describe('orderService - SCM Logistics Endpoints', () => {
    it('fetches SCM orders via GET /orders/scm/orders', async () => {
      await orderService.scmGetOrders();
      const hasScmCall = capturedCalls.some((c) => c.url === '/orders/scm/orders');
      assert.strictEqual(hasScmCall, true);
    });

    it('fetches SCM order details via GET /orders/scm/{id}', async () => {
      await orderService.scmGetOrderDetail(105);
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/orders/scm/105');
    });

    it('updates SCM details via PUT /orders/scm/{id}/complete', async () => {
      const scmData = {
        invoiceNumber: 'INV-2026-789',
        trackingId: 'TRK-987654',
        courierName: 'DTDC'
      };
      await orderService.scmUpdateDetails(105, scmData);
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/orders/scm/105/complete');
      assert.strictEqual(capturedCalls[0].data.invoiceNumber, 'INV-2026-789');
    });

    it('dispatches order via PUT /orders/scm/{id}/dispatch', async () => {
      await orderService.scmDispatchOrder(105);
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/orders/scm/105/dispatch');
    });

    it('marks order delivered via PUT /orders/scm/{id}/deliver', async () => {
      await orderService.scmDeliverOrder(105, { adminNotes: 'Delivered to client reception' });
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/orders/scm/105/deliver');
      assert.strictEqual(capturedCalls[0].data.adminNotes, 'Delivered to client reception');
    });
  });
});
