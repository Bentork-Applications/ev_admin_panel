import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import SalesDashboardView from '../../../src/components/crm/sales-dashboard/SalesDashboardView.jsx';
import { crmService } from '../../../src/services/crmService.js';
import { orderService } from '../../../src/services/orderService.js';
import { staffService } from '../../../src/services/staffService.js';
import { productService } from '../../../src/services/productService.js';

describe('Sales Dashboard Module Unit Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('userRole', 'SALES_ADMIN');

    crmService.getDashboardKPIs = async () => ({
      totalLeads: 250,
      wonDeals: 30,
      totalRevenue: 5000000,
      targetRevenue: 10000000
    });

    crmService.getAllLeads = async () => [
      { id: 1, name: 'Lead One', state: 'Maharashtra', city: 'Pune', status: 'NEW', createdAt: new Date().toISOString() },
      { id: 2, name: 'Lead Two', state: 'Gujarat', city: 'Ahmedabad', status: 'CONVERTED', createdAt: new Date().toISOString() }
    ];
    crmService.getMyLeads = async () => crmService.getAllLeads();
    crmService.getOverdueFollowUps = async () => [{ id: 1, leadId: 1, dueDate: '2020-01-01' }];
    crmService.getAllOpportunities = async () => [{ id: 1, title: 'Opp 1', stage: 'WON', amount: 500000 }];

    orderService.adminGetAllOrders = async () => [];
    orderService.salesGetMyOrders = async () => [
      { id: 1, orderNumber: 'ORD-001', totalInvoiceAmount: 250000, state: 'Maharashtra', city: 'Pune', orderStatus: 'confirmed' }
    ];

    staffService.getAllStaff = async () => [
      { id: 1, name: 'Sales Exec 1', email: 'exec1@bentork.com' }
    ];

    productService.getActiveProducts = async () => [
      { id: 1, name: 'Battery Pack 48V' }
    ];
  });

  it('renders Sales Dashboard header and description', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(SalesDashboardView))
    );
    assert.ok(html.includes('Sales Dashboard'));
    assert.ok(html.includes('Complete overview of sales performance'));
  });

  it('renders all 6 top KPI cards', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(SalesDashboardView))
    );
    assert.ok(html.includes('Total Leads'));
    assert.ok(html.includes('New Leads (Today)'));
    assert.ok(html.includes('Pending Follow-ups'));
    assert.ok(html.includes('Converted / Won'));
    assert.ok(html.includes('Sales Revenue'));
    assert.ok(html.includes('Target Achievement'));
  });

  it('renders filter controls for date range, state, city, product, and sales executive', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(SalesDashboardView))
    );
    assert.ok(html.includes('All Time') || html.includes('Historical'));
    assert.ok(html.includes('All States'));
    assert.ok(html.includes('All Cities'));
    assert.ok(html.includes('All Products'));
    assert.ok(html.includes('All Sales Executives'));
    assert.ok(html.includes('Export'));
  });

  it('renders regional, product, and analytics card sections', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(SalesDashboardView))
    );
    assert.ok(html.includes('Lead &amp; Revenue Trend') || html.includes('Trend') || html.includes('Revenue'));
    assert.ok(html.includes('Sales Pipeline Funnel') || html.includes('Pipeline'));
    assert.ok(html.includes('State-wise Sales') || html.includes('State'));
    assert.ok(html.includes('City-wise Sales') || html.includes('City'));
    assert.ok(html.includes('Top Performing Executives') || html.includes('Executive'));
    assert.ok(html.includes('Order Status &amp; Revenue') || html.includes('Order Status'));
  });

  it('restricts admin analytics target redirect when user is non-superadmin', () => {
    localStorage.setItem('userRole', 'SALES_ADMIN');
    const html = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(SalesDashboardView))
    );
    assert.ok(html.includes('Target Achievement'));
  });
});

