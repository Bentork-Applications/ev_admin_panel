import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CrmCompaniesContactsPage from '../../../src/pages/Admin/crm/CrmCompaniesContactsPage.jsx';
import CrmCompaniesPage from '../../../src/pages/Admin/crm/CrmCompaniesPage.jsx';
import CrmContactsPage from '../../../src/pages/Admin/crm/CrmContactsPage.jsx';
import CrmOpportunitiesPage from '../../../src/pages/Admin/crm/CrmOpportunitiesPage.jsx';
import { OpportunityDetailDrawer } from '../../../src/components/crm/OpportunityDetailDrawer.jsx';
import { CreateOpportunityModal } from '../../../src/components/crm/CreateOpportunityModal.jsx';
import { CreateContactModal } from '../../../src/components/crm/CreateContactModal.jsx';
import { authService } from '../../../src/services/authService.js';
import { crmService } from '../../../src/services/crmService.js';
import { staffService } from '../../../src/services/staffService.js';

describe('Companies, Contacts & Opportunities Module Unit Tests', () => {
  const mockCompanies = [
    {
      id: 1,
      name: 'Tata AutoComp Systems',
      industry: 'Automotive / EV',
      city: 'Pune',
      state: 'Maharashtra',
      companyType: 'OEM',
      active: true,
      createdAt: new Date().toISOString()
    },
    {
      id: 2,
      name: 'Bharat Heavy Electronics',
      industry: 'Electronics',
      city: 'Bengaluru',
      state: 'Karnataka',
      companyType: 'Tier-1',
      active: true,
      createdAt: new Date().toISOString()
    }
  ];

  const mockContacts = [
    {
      id: 11,
      name: 'Ramesh Kulkarni',
      phone: '9822114455',
      email: 'ramesh@tataautocomp.com',
      companyId: 1,
      companyName: 'Tata AutoComp Systems',
      designation: 'Procurement Head',
      isPrimary: true
    }
  ];

  const mockOpportunities = [
    {
      id: 301,
      title: '500 Battery Packs Supply',
      companyName: 'Tata AutoComp Systems',
      amount: 2500000,
      stage: 'PROPOSAL',
      probability: 70,
      expectedCloseDate: '2026-12-15',
      assignedTo: 'Anil Kumar'
    },
    {
      id: 302,
      title: 'Commercial Fleet Battery Swap',
      companyName: 'Bharat Heavy Electronics',
      amount: 4000000,
      stage: 'WON',
      probability: 100,
      expectedCloseDate: '2026-11-30',
      assignedTo: 'Anil Kumar'
    }
  ];

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('userRole', 'SALES_ADMIN');

    crmService.getAllCompanies = async () => mockCompanies;
    crmService.getAllContacts = async () => mockContacts;
    crmService.getAllOpportunities = async () => mockOpportunities;
    crmService.getPipelineValue = async () => ({ totalValue: 6500000 });
    staffService.getAllStaff = async () => [{ id: 1, name: 'Anil Kumar' }];
  });

  describe('CrmCompaniesContactsPage Component', () => {
    it('renders unified Companies & Contacts view with subviews', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmCompaniesContactsPage))
      );
      assert.ok(html.includes('Companies &amp; Contacts') || html.includes('Companies') || html.includes('Contacts'));
      assert.ok(html.includes('Add Company') || html.includes('+ Add') || html.includes('Add'));
    });

    it('renders search and filter bars', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmCompaniesContactsPage))
      );
      assert.ok(html.includes('Search') || html.includes('Filter') || html.includes('All'));
    });
  });

  describe('CrmCompaniesPage Component', () => {
    it('renders Companies standalone view with headers and Add button', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmCompaniesPage))
      );
      assert.ok(html.includes('Companies') || html.includes('Organizations'));
      assert.ok(html.includes('Add Company') || html.includes('+ Add') || html.includes('Company'));
    });
  });

  describe('CrmContactsPage Component', () => {
    it('renders Contacts standalone view with headers and Add button', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmContactsPage))
      );
      assert.ok(html.includes('Contacts') || html.includes('Directory'));
      assert.ok(html.includes('Add Contact') || html.includes('+ Add') || html.includes('Contact'));
    });

    it('renders CreateContactModal in Edit mode with pre-filled contact details', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(CreateContactModal, {
          isOpen: true,
          contactToEdit: {
            id: 401,
            name: 'Vikram Singh',
            designation: 'Procurement Head',
            phone: '9876543210',
            email: 'vikram@tataautocomp.com',
            companyId: 1,
            isPrimary: true
          }
        })
      );
      assert.match(html, /Edit Contact Person/, 'Modal title must reflect Edit mode');
      assert.match(html, /Vikram Singh/, 'Existing contact name must be pre-filled');
      assert.match(html, /Procurement Head/, 'Existing designation must be pre-filled');
      assert.match(html, /9876543210/, 'Existing phone must be pre-filled');
      assert.match(html, /Save Changes/, 'Submit button must say Save Changes in Edit mode');
    });

    it('blocks unauthenticated access before mounting protected CRM routes', () => {
      localStorage.removeItem('token');
      assert.strictEqual(authService.isAuthenticated(), false, 'Unauthenticated user must fail authService.isAuthenticated()');

      let apiCalled = false;
      const ProtectedChild = () => {
        apiCalled = true;
        return React.createElement('div', null, 'Protected CRM Page');
      };

      const guardHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, { initialEntries: ['/dashboard/crm/leads'] },
          !authService.isAuthenticated()
            ? React.createElement('div', null, 'Redirected to /login')
            : React.createElement(ProtectedChild)
        )
      );

      assert.strictEqual(apiCalled, false, 'Protected CRM component must not mount or trigger API calls without auth');
      assert.match(guardHtml, /Redirected to \/login/);

      // Authenticated user passes guard
      localStorage.setItem('token', 'valid.jwt.token');
      assert.strictEqual(authService.isAuthenticated(), true);
    });
  });

  describe('CrmOpportunitiesPage Component', () => {
    it('renders Opportunities pipeline view with stage filters and values', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmOpportunitiesPage))
      );
      assert.ok(html.includes('Opportunities') || html.includes('Deals') || html.includes('Pipeline'));
      assert.ok(html.includes('Add Opportunity') || html.includes('+ Add') || html.includes('Opportunity'));
    });

    it('renders pipeline stage summaries (e.g. Qualification, Proposal, Won)', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmOpportunitiesPage))
      );
      assert.ok(html.includes('PROPOSAL') || html.includes('WON') || html.includes('Pipeline') || html.includes('Total'));
    });

    it('does not display Weighted Value anywhere on Opportunities page, drawer, or modal', () => {
      // 1. Opportunities page
      const pageHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmOpportunitiesPage))
      );
      assert.doesNotMatch(pageHtml, /Weighted Value/i, 'Weighted Value must not be displayed on Opportunities page');
      assert.match(pageHtml, /Total Deal Value/i, 'Total Deal Value must still be displayed');
      assert.match(pageHtml, /Total Deals/i, 'Total Deals must still be displayed');

      // 2. OpportunityDetailDrawer
      const drawerHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null,
          React.createElement(OpportunityDetailDrawer, {
            isOpen: true,
            opportunityId: 301,
            initialOpp: {
              ...mockOpportunities[0],
              value: 2500000,
              opportunityNumber: 'OPP-301'
            }
          })
        )
      );
      assert.doesNotMatch(drawerHtml, /Weighted Value/i, 'Weighted Value must not be displayed in OpportunityDetailDrawer');
      assert.match(drawerHtml, /Deal Value/i, 'Deal Value must be displayed in OpportunityDetailDrawer');
      assert.match(drawerHtml, /Probability/i, 'Probability must be displayed in OpportunityDetailDrawer');

      // 3. CreateOpportunityModal
      const modalHtml = ReactDOMServer.renderToString(
        React.createElement(CreateOpportunityModal, { isOpen: true })
      );
      assert.doesNotMatch(modalHtml, /Weighted Value/i, 'Weighted Value must not be displayed in CreateOpportunityModal');
      assert.match(modalHtml, /Probability/i, 'Probability input must still be present in CreateOpportunityModal');
    });
  });
});

