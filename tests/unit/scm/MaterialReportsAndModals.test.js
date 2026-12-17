import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MaterialReports from '../../../src/pages/Admin/MaterialReports.jsx';
import { ScmDetailsModal } from '../../../src/components/orders/ScmDetailsModal.jsx';
import ScmAdmin from '../../../src/pages/Admin/ScmAdmin.jsx';
import { inventoryService } from '../../../src/services/inventoryService.js';
import { procurementService } from '../../../src/services/procurementService.js';
import { productService } from '../../../src/services/productService.js';
import { staffService } from '../../../src/services/staffService.js';

describe('Material Reports, SCM Logistics Modal & SCM Admin Unit Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('userRole', 'SCM_ADMIN');

    procurementService.getAllVendors = async () => [
      { id: 1, name: 'Lithium Power Ltd', gstNumber: '27AABCL1234D1Z5' }
    ];

    procurementService.getAllPurchaseOrders = async () => [
      { id: 101, poNumber: 'PO-2026-001', vendor: { id: 1, name: 'Lithium Power Ltd' }, status: 'Approved', totalAmount: 500000 }
    ];

    productService.getActiveProducts = async () => [
      { id: 10, name: 'EV Battery 48V', category: 'EV Battery', brand: 'Bentork', active: true }
    ];

    inventoryService.getAllMaterialIn = async () => [
      {
        id: 201,
        receiptNumber: 'IN-2026-001',
        purchaseOrderId: 101,
        poNumber: 'PO-2026-001',
        vendorName: 'Lithium Power Ltd',
        vendorInvoiceNumber: 'INV-LP-889',
        totalQuantity: 20,
        receivedByEmail: 'scm.admin@bentork.com',
        createdAt: '2026-11-15T10:00:00Z',
        items: [{ id: 1, productName: 'EV Battery 48V', receivedQuantity: 20 }]
      }
    ];

    inventoryService.getAllMaterialOut = async () => [
      {
        id: 301,
        issueNumber: 'OUT-2026-001',
        product: { id: 10, name: 'EV Battery 48V' },
        quantity: 5,
        purpose: 'Production Assembly',
        issuedTo: 'Line Supervisor Ramesh',
        issuedByEmail: 'scm.admin@bentork.com',
        createdAt: '2026-11-16T11:00:00Z'
      }
    ];

    inventoryService.getAllStock = async () => [
      {
        id: 1,
        product: { id: 10, name: 'EV Battery 48V', category: 'EV Battery', modelNumber: 'BT-48-100', brand: 'Bentork' },
        availableQuantity: 45,
        minThreshold: 10
      }
    ];

    staffService.getAllStaff = async () => [
      { id: 1, name: 'SCM Manager Ramesh', email: 'ramesh.scm@bentork.com', role: 'SCM_ADMIN', status: 'Active' }
    ];
  });

  describe('MaterialReports Page', () => {
    it('renders all 5 SCM report category tabs and export buttons', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(MaterialReports))
      );

      assert.ok(html.includes('1. Material IN Report'));
      assert.ok(html.includes('2. Material OUT Report'));
      assert.ok(html.includes('3. Inventory Stock Report'));
      assert.ok(html.includes('4. Vendor Report'));
      assert.ok(html.includes('5. Purchase Order Report'));
      assert.ok(html.includes('Download Report (CSV)'));
      assert.ok(html.includes('Download PDF'));
    });

    it('renders report KPI cards and search input', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(MaterialReports))
      );

      assert.ok(html.includes('Total Inward Receipts'));
      assert.ok(html.includes('Total Outward Issues'));
      assert.ok(html.includes('Active Stock Items'));
      assert.ok(html.includes('Registered Vendors'));
      assert.ok(html.includes('Total Purchase Orders'));
      assert.ok(html.includes('placeholder="Search in this report..."'));
    });
  });

  describe('ScmDetailsModal Component', () => {
    it('returns null when showScmModal is false or orderForScm is null', () => {
      const htmlClosed = ReactDOMServer.renderToString(
        React.createElement(ScmDetailsModal, { showScmModal: false, orderForScm: null })
      );
      assert.strictEqual(htmlClosed, '');
    });

    it('renders invoice, courier, tracking ID, and item barcode fields when opened', () => {
      const mockOrder = {
        id: 105,
        orderNumber: 'ORD-2026-105',
        customerName: 'QuickFleet Corp',
        quantity: 2
      };
      const mockFormData = {
        invoiceNumber: 'INV-2026-105',
        courierName: 'DTDC Express',
        trackingId: 'TRK99887766'
      };
      const mockItemDetails = [
        {
          id: 1,
          productDetails: 'EV Battery 60V 30Ah',
          quantity: 2,
          startBarcode: 'BAR001',
          endBarcode: 'BAR002',
          warrantyStartDate: '2026-11-20',
          warrantyEndDate: '2028-11-20',
          totalWarrantyLabel: '2 Years'
        }
      ];

      const html = ReactDOMServer.renderToString(
        React.createElement(ScmDetailsModal, {
          showScmModal: true,
          orderForScm: mockOrder,
          scmFormData: mockFormData,
          setScmFormData: () => {},
          scmItemDetails: mockItemDetails,
          setScmItemDetails: () => {},
          scmFormErrors: {},
          handleCompleteScm: () => {}
        })
      );

      assert.ok(html.includes('Fill SCM Details'));
      assert.ok(html.includes('ORD-2026-105'));
      assert.ok(html.includes('Common Order Shipment Details'));
      assert.ok(html.includes('Invoice Number *'));
      assert.ok(html.includes('Tracking ID *'));
      assert.ok(html.includes('Start Barcode *'));
      assert.ok(html.includes('End Barcode *'));
      assert.ok(html.includes('Submit SCM Complete'));
    });
  });

  describe('ScmAdmin Page', () => {
    it('renders SCM Admin management view with action controls', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(ScmAdmin, { baseUrl: 'http://localhost:8080/api' }))
      );

      assert.ok(html.includes('SCM Admin Management'));
      assert.ok(html.includes('Add SCM Admin'));
    });

    it('renders MaterialReports date-range filters cleanly with memoized isWithinDateRange', async () => {
      const { default: MaterialReports } = await import('../../../src/pages/Admin/MaterialReports.jsx');
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(MaterialReports))
      );

      assert.ok(html.includes('Material Reports'));
      assert.ok(html.includes('type="date"'));
    });
  });
});
