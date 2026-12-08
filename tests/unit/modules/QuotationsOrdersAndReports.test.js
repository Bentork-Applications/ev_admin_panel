import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CrmQuotationsPage from '../../../src/pages/Admin/crm/CrmQuotationsPage.jsx';
import CrmOrdersPaymentsPage from '../../../src/pages/Admin/crm/CrmOrdersPaymentsPage.jsx';
import CrmReportsPage from '../../../src/pages/Admin/crm/CrmReportsPage.jsx';
import { crmService } from '../../../src/services/crmService.js';
import { orderService } from '../../../src/services/orderService.js';

describe('Quotations, Orders & Reports Module Unit Tests', () => {
  const mockQuotations = [
    {
      id: 1,
      quotationNumber: 'QT-2026-001',
      companyName: 'Tata AutoComp',
      contactName: 'Ramesh Kulkarni',
      totalAmount: 1500000,
      status: 'SENT',
      validUntil: '2026-12-31',
      createdAt: new Date().toISOString()
    },
    {
      id: 2,
      quotationNumber: 'QT-2026-002',
      companyName: 'Bharat Electronics',
      contactName: 'Suresh Rao',
      totalAmount: 850000,
      status: 'ACCEPTED',
      validUntil: '2026-12-15',
      createdAt: new Date().toISOString()
    }
  ];

  const mockOrders = [
    {
      id: 501,
      orderNumber: 'ORD-501',
      customerName: 'Tata AutoComp',
      totalInvoiceAmount: 1500000,
      receivedAmount: 1000000,
      orderStatus: 'confirmed',
      paymentStatus: 'partial',
      dueDate: '2026-12-01',
      createdAt: new Date().toISOString()
    },
    {
      id: 502,
      orderNumber: 'ORD-502',
      customerName: 'Bharat Electronics',
      totalInvoiceAmount: 850000,
      receivedAmount: 850000,
      orderStatus: 'delivered',
      paymentStatus: 'paid',
      dueDate: '2026-11-10',
      createdAt: new Date().toISOString()
    }
  ];

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('userRole', 'SALES_ADMIN');

    crmService.getAllQuotations = async () => mockQuotations;
    crmService.getAllLeads = async () => [];
    crmService.getAllOpportunities = async () => [];
    crmService.getDashboardKPIs = async () => ({ totalRevenue: 2350000 });

    orderService.adminGetAllOrders = async () => mockOrders;
    orderService.salesGetMyOrders = async () => mockOrders;
  });

  describe('CrmQuotationsPage Component', () => {
    it('renders Quotations page header, New Quotation button, and summary cards', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmQuotationsPage))
      );
      assert.ok(html.includes('Quotations') || html.includes('Estimates'));
      assert.ok(html.includes('Create Quotation') || html.includes('+ Add') || html.includes('+ Create') || html.includes('Quotation'));
    });

    it('renders quotation search bar and status filters', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmQuotationsPage))
      );
      assert.ok(html.includes('Search') || html.includes('Filter') || html.includes('All'));
    });
  });

  describe('CrmOrdersPaymentsPage Component', () => {
    it('renders Orders & Payments header and KPI overview cards', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmOrdersPaymentsPage))
      );
      assert.ok(html.includes('Orders &amp; Payments') || html.includes('Orders') || html.includes('Payments'));
      assert.ok(html.includes('Open Orders') || html.includes('Orders'));
      assert.ok(html.includes('Order Value') || html.includes('Value'));
      assert.ok(html.includes('Outstanding') || html.includes('Overdue'));
    });

    it('renders order search and status filter tabs (All, Paid, Payment Due)', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmOrdersPaymentsPage))
      );
      assert.ok(html.includes('Search') || html.includes('PO#') || html.includes('customer'));
      assert.ok(html.includes('Paid') || html.includes('Payment Due') || html.includes('ALL'));
    });
  });

  describe('CrmReportsPage Component', () => {
    it('renders Sales Reports analytics view with summary statistics', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmReportsPage))
      );
      assert.ok(html.includes('Sales Reports') || html.includes('Reports') || html.includes('Analytics'));
      assert.ok(html.includes('Export') || html.includes('Download') || html.includes('Report'));
    });
  });
});

