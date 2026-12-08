import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MaterialIn from '../../../src/pages/Admin/MaterialIn.jsx';
import MaterialOut from '../../../src/pages/Admin/MaterialOut.jsx';
import InventoryStock from '../../../src/pages/Admin/InventoryStock.jsx';
import { inventoryService } from '../../../src/services/inventoryService.js';
import { procurementService } from '../../../src/services/procurementService.js';
import { productService } from '../../../src/services/productService.js';

describe('Material IN, Material OUT & Inventory Stock Module Unit Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('userRole', 'SCM_ADMIN');

    procurementService.getAllVendors = async () => [];
    procurementService.getAllPurchaseOrders = async () => [];
    productService.getActiveProducts = async () => [];
    inventoryService.getAllMaterialIn = async () => [];
    inventoryService.getAllMaterialOut = async () => [];
    inventoryService.getAllStock = async () => [];
  });

  describe('Material IN Page', () => {
    it('renders Material IN header, action controls, and search bar', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(MaterialIn))
      );

      assert.ok(html.includes('Material IN'));
      assert.ok(html.includes('Process Material IN'));
      assert.ok(html.includes('placeholder="Search Receipt#, PO#, Invoice#, Received By..."'));
    });

    it('renders Material Inward loading state on initial render', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(MaterialIn))
      );

      assert.ok(html.includes('Loading Inward Receipts...'));
    });
  });

  describe('Material OUT Page', () => {
    it('renders Material OUT header, issue action button, and search input', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(MaterialOut))
      );

      assert.ok(html.includes('Material OUT'));
      assert.ok(html.includes('Issue Material'));
      assert.ok(html.includes('placeholder="Search Issue#, Product, Recipient, Purpose..."'));
    });

    it('renders Material OUT metric cards', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(MaterialOut))
      );

      assert.ok(html.includes('Total Material OUT Issues'));
      assert.ok(html.includes('Total Units Issued'));
    });
  });

  describe('Inventory Stock Page', () => {
    it('renders Inventory Stock header, metric summary cards, and search filters', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(InventoryStock))
      );

      assert.ok(html.includes('Inventory Stock'));
      assert.ok(html.includes('Total Inventory Units'));
      assert.ok(html.includes('Catalog Products'));
      assert.ok(html.includes('Low Stock Alert'));
    });

    it('renders stock loading ledger state on initial mount', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(InventoryStock))
      );

      assert.ok(html.includes('Calculating live stock ledger balances...'));
    });
  });
});
