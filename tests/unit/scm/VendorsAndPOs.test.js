import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import Vendors from '../../../src/pages/Admin/Vendors.jsx';
import PurchaseOrders from '../../../src/pages/Admin/PurchaseOrders.jsx';
import { procurementService } from '../../../src/services/procurementService.js';
import { inventoryService } from '../../../src/services/inventoryService.js';
import { productService } from '../../../src/services/productService.js';

describe('Vendors & Purchase Orders Module Unit Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('userRole', 'SCM_ADMIN');

    procurementService.getAllVendors = async () => [
      {
        id: 1,
        name: 'Lithium Power Ltd',
        gstNumber: '27AABCL1234D1Z5',
        contactPerson: 'Rajesh Kumar',
        contactNumber: '+91 9876543210',
        email: 'rajesh@lithiumpower.in',
        address: 'Bhosari MIDC, Pune',
        bankDetails: 'HDFC Bank - A/C 50200012345678'
      }
    ];

    procurementService.getAllPurchaseOrders = async () => [
      {
        id: 101,
        poNumber: 'PO-2026-001',
        vendor: { id: 1, name: 'Lithium Power Ltd' },
        status: 'Approved',
        expectedDeliveryDate: '2026-12-15',
        totalAmount: 500000,
        items: [
          { id: 1, product: { id: 10, name: 'Lithium Cell 3.2V' }, quantity: 100, unitPrice: 5000 }
        ]
      }
    ];

    procurementService.getPurchaseOrdersByVendorId = async () => procurementService.getAllPurchaseOrders();
    inventoryService.getAllMaterialIn = async () => [];
    productService.getActiveProducts = async () => [];
  });

  describe('Vendors Page', () => {
    it('renders Vendors page header, search input, and Add Vendor button', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(Vendors))
      );

      assert.ok(html.includes('Vendor Management &amp; Procurement') || html.includes('Vendors'));
      assert.ok(html.includes('Add Vendor'));
      assert.ok(html.includes('placeholder="Search by vendor, GST, email, phone..."'));
    });

    it('renders vendor summary metrics cards and initial loading state', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(Vendors))
      );

      assert.ok(html.includes('Total Active Vendors'));
      assert.ok(html.includes('GST Registered'));
      assert.ok(html.includes('Loading vendors...'));
    });
  });

  describe('Purchase Orders Page', () => {
    it('renders Purchase Orders header, action buttons, and status filter tabs', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(PurchaseOrders, { userRole: 'SCM_ADMIN' }))
      );

      assert.ok(html.includes('Purchase Orders'));
      assert.ok(html.includes('Create PO'));
      assert.ok(html.includes('All Statuses'));
      assert.ok(html.includes('Draft'));
      assert.ok(html.includes('Approved'));
      assert.ok(html.includes('Fulfilled'));
    });

    it('renders PO metric cards and search input', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(PurchaseOrders, { userRole: 'SCM_ADMIN' }))
      );

      assert.ok(html.includes('Total POs'));
      assert.ok(html.includes('Draft (Pending Approval)'));
      assert.ok(html.includes('Approved &amp; Open') || html.includes('Approved & Open'));
      assert.ok(html.includes('placeholder="Search PO#, Vendor, Location..."'));
    });

    it('resolves SCM_ADMIN from JWT token when propUserRole is omitted and localStorage.userRole is stale', () => {
      const originalStorage = globalThis.localStorage;
      const scmToken = `h.${Buffer.from(JSON.stringify({ authorities: ['SCM_ADMIN'] })).toString('base64')}.s`;
      globalThis.localStorage = {
        getItem: (k) => (k === 'token' ? scmToken : k === 'userRole' ? 'SALES_ADMIN' : null)
      };

      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(PurchaseOrders))
      );

      assert.ok(html.includes('Create PO'));
      globalThis.localStorage = originalStorage;
    });
  });
});
