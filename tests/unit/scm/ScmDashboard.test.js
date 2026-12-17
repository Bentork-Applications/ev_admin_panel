import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ScmDashboard from '../../../src/pages/Admin/dashboards/ScmDashboard.jsx';
import { procurementService } from '../../../src/services/procurementService.js';
import { inventoryService } from '../../../src/services/inventoryService.js';
import { orderService } from '../../../src/services/orderService.js';

describe('SCM Dashboard Component Unit Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('userRole', 'SCM_ADMIN');

    procurementService.getAllVendors = async () => [
      { id: 1, name: 'Lithium India Pvt Ltd', gstNumber: '27AABCL1234D1Z5', contactPerson: 'Ramesh', email: 'ramesh@lithium.in' }
    ];

    procurementService.getAllPurchaseOrders = async () => [
      { id: 101, poNumber: 'PO-2026-001', vendor: { id: 1, name: 'Lithium India Pvt Ltd' }, status: 'Approved', totalAmount: 450000 }
    ];

    inventoryService.getAllMaterialIn = async () => [
      { id: 201, receiptNumber: 'IN-2026-001', purchaseOrderId: 101, vendorInvoiceNumber: 'INV-789', quantity: 25 }
    ];

    inventoryService.getAllMaterialOut = async () => [
      { id: 301, issueNumber: 'OUT-2026-001', product: { id: 1, name: 'EV Battery 48V' }, quantity: 5, issuedTo: 'Assembly Tech 1', purpose: 'Production' }
    ];

    inventoryService.getAllStock = async () => [
      { id: 1, product: { id: 1, name: 'EV Battery 48V', category: 'EV Battery' }, availableQuantity: 45, minThreshold: 10 }
    ];

    orderService.scmGetOrders = async () => [
      { id: 501, orderNumber: 'ORD-2026-101', orderStatus: 'production_complete', customerName: 'Apex Fleet' }
    ];
    orderService.adminGetAllOrders = async () => orderService.scmGetOrders();
  });

  it('renders SCM Dashboard hero banner and title', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(ScmDashboard))
    );

    assert.ok(html.includes('Supply Chain &amp; Logistics Management') || html.includes('Bentork SCM Command Center'));
    assert.ok(html.includes('Refresh Data'));
  });

  it('renders KPI quick-navigation cards for all 6 SCM domains', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(ScmDashboard))
    );

    assert.ok(html.includes('Registered Vendors'));
    assert.ok(html.includes('Purchase Orders'));
    assert.ok(html.includes('Material IN (Receipts)'));
    assert.ok(html.includes('Material OUT (Issues)'));
    assert.ok(html.includes('Material Reports'));
  });

  it('renders operational audit tabs and search toolbar', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(ScmDashboard))
    );

    assert.ok(html.includes('Purchase Orders'));
    assert.ok(html.includes('Material IN'));
    assert.ok(html.includes('Material OUT'));
    assert.ok(html.includes('Stock Watch'));
    assert.ok(html.includes('SCM Queue'));
    assert.ok(html.includes('Vendors'));
    assert.ok(html.includes('placeholder="Search po..."'));
  });

  it('renders operational section and loading indicator on initial mount', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(ScmDashboard))
    );

    assert.ok(html.includes('Loading SCM activity data...') || html.includes('scm-data-section'));
  });

  it('uses JWT authorities over stale localStorage userRole for SCM_ADMIN vs ADMIN role detection', async () => {
    const { getAuthenticatedUserRole, isAdminRole } = await import('../../../src/utils/jwtUtils.js');
    const originalStorage = globalThis.localStorage;
    const scmToken = `h.${Buffer.from(JSON.stringify({ authorities: ['SCM_ADMIN'] })).toString('base64')}.s`;
    globalThis.localStorage = {
      getItem: (k) => (k === 'token' ? scmToken : k === 'userRole' ? 'ADMIN' : null)
    };
    const role = getAuthenticatedUserRole();
    assert.strictEqual(role, 'SCM_ADMIN');
    assert.strictEqual(isAdminRole(role), false);
    globalThis.localStorage = originalStorage;
  });
});
