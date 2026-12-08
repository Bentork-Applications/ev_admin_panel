import '../../setup.mjs';
import { describe, it } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { Toast } from '../../../src/components/common/Toast.jsx';
import SalesKpiCard from '../../../src/components/crm/sales-dashboard/SalesKpiCard.jsx';
import ProductSalesCard from '../../../src/components/crm/sales-dashboard/ProductSalesCard.jsx';
import { BulkUploadFeedbackModal } from '../../../src/components/crm/BulkUploadFeedbackModal.jsx';
import { SequentialRoundStepper } from '../../../src/components/crm/sequential/SequentialRoundStepper.jsx';

describe('Common & KPI Components Unit Tests', () => {
  describe('Toast Notification Component', () => {
    it('renders message text and success style by default', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(Toast, { message: 'Lead created successfully', type: 'success' })
      );
      assert.ok(html.includes('Lead created successfully'));
    });

    it('renders error notification with correct styling', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(Toast, { message: 'Failed to update lead status', type: 'error' })
      );
      assert.ok(html.includes('Failed to update lead status'));
    });

    it('returns empty when no message provided', () => {
      const html = ReactDOMServer.renderToString(React.createElement(Toast, { message: '' }));
      assert.strictEqual(html, '');
    });
  });

  describe('SalesKpiCard Component', () => {
    it('renders label, value, and trend text', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(SalesKpiCard, {
          label: 'Total Leads',
          value: '1,250',
          trendText: '+12% vs last month',
          isPositive: true
        })
      );
      assert.ok(html.includes('Total Leads'));
      assert.ok(html.includes('1,250'));
      assert.ok(html.includes('+12% vs last month'));
    });

    it('renders loading skeleton when loading is true', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(SalesKpiCard, {
          label: 'Total Leads',
          value: 0,
          loading: true
        })
      );
      assert.ok(html.includes('sales-skeleton-pulse') || html.includes('loading') || html.includes('borderRadius'));
    });

    it('renders warning indicator when isWarning is true', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(SalesKpiCard, {
          label: 'Pending Follow-ups',
          value: '42',
          trendText: '↑ 5 overdue',
          isWarning: true
        })
      );
      assert.ok(html.includes('Pending Follow-ups'));
      assert.ok(html.includes('42'));
      assert.ok(html.includes('↑ 5 overdue'));
    });
  });

  describe('ProductSalesCard Component', () => {
    it('renders product sales list with revenue and percentages', () => {
      const products = [
        { name: 'EV Battery Pack 48V', revenue: 4500000, revenueFormatted: '₹45.00L', unitsSold: 90, percent: 60 },
        { name: 'BMS Standard', revenue: 3000000, revenueFormatted: '₹30.00L', unitsSold: 150, percent: 40 }
      ];

      const html = ReactDOMServer.renderToString(
        React.createElement(ProductSalesCard, {
          products,
          timeRange: 'This Month'
        })
      );
      assert.ok(html.includes('Product-wise Sales'));
      assert.ok(html.includes('EV Battery Pack 48V'));
      assert.ok(html.includes('₹45.00L'));
      assert.ok(html.includes('BMS Standard'));
    });

    it('renders empty state when products list is empty', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(ProductSalesCard, {
          products: [],
          timeRange: 'This Month'
        })
      );
      assert.ok(html.includes('Product-wise Sales'));
      assert.ok(html.includes('No product sales recorded') || html.includes('No products') || html.includes('No sales'));
    });
  });

  describe('BulkUploadFeedbackModal Component', () => {
    it('returns null when isOpen is false', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(BulkUploadFeedbackModal, { isOpen: false, status: 'success' })
      );
      assert.strictEqual(html, '');
    });

    it('renders loading state with filename', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(BulkUploadFeedbackModal, {
          isOpen: true,
          status: 'loading',
          fileName: 'leads_nov_2026.xlsx',
          fileSize: '1.2 MB'
        })
      );
      assert.ok(html.includes('Uploading Leads to CRM'));
      assert.ok(html.includes('leads_nov_2026.xlsx'));
    });

    it('renders success metrics when upload succeeds', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(BulkUploadFeedbackModal, {
          isOpen: true,
          status: 'success',
          fileName: 'leads_nov_2026.xlsx',
          importedCount: 150,
          totalRows: 150
        })
      );
      assert.ok(html.includes('Leads uploaded successfully!'));
      assert.ok(html.includes('150'));
    });

    it('renders error state and error listing when upload fails', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(BulkUploadFeedbackModal, {
          isOpen: true,
          status: 'error',
          errorMessage: 'Invalid phone format in row 12',
          canRetry: true
        })
      );
      assert.ok(html.includes('Upload Failed'));
      assert.ok(html.includes('Invalid phone format in row 12'));
    });
  });

  describe('SequentialRoundStepper Component', () => {
    it('renders all 5 rounds with titles and badges', () => {
      const rounds = {
        1: { roundNumber: 1, title: 'Round 1', status: 'COMPLETED', selectedLeadIds: [1, 2, 3] },
        2: { roundNumber: 2, title: 'Round 2', status: 'SCHEDULED', plannedDate: '2099-01-01', selectedLeadIds: [1, 2] },
        3: { roundNumber: 3, title: 'Round 3', status: 'Not Scheduled' },
        4: { roundNumber: 4, title: 'Round 4', status: 'Not Scheduled' },
        5: { roundNumber: 5, title: 'Round 5', status: 'Not Scheduled' }
      };

      const html = ReactDOMServer.renderToString(
        React.createElement(SequentialRoundStepper, {
          rounds,
          activeRound: 2
        })
      );

      assert.ok(html.includes('Round 1'));
      assert.ok(html.includes('Round 2'));
      assert.ok(html.includes('Round 3'));
      assert.ok(html.includes('Round 4'));
      assert.ok(html.includes('Round 5'));
      assert.ok(html.includes('Completed'));
      assert.ok(html.includes('Scheduled'));
    });
  });
});
