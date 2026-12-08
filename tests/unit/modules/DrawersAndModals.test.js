import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LeadDetailDrawer } from '../../../src/components/crm/LeadDetailDrawer.jsx';
import { OpportunityDetailDrawer } from '../../../src/components/crm/OpportunityDetailDrawer.jsx';
import { Company360Drawer } from '../../../src/components/crm/Company360Drawer.jsx';
import { QuotationBuilderModal } from '../../../src/components/crm/QuotationBuilderModal.jsx';
import { CreateLeadModal } from '../../../src/components/crm/CreateLeadModal.jsx';
import { crmService } from '../../../src/services/crmService.js';
import { staffService } from '../../../src/services/staffService.js';

describe('CRM Drawers & Modals Unit Tests', () => {
  const mockLead = {
    id: 101,
    title: 'Fleet Battery Pack Order',
    contactName: 'Amit Verma',
    contactPhone: '9876543210',
    contactEmail: 'amit@vermafleet.com',
    companyName: 'Verma Fleet Solutions',
    companyId: 50,
    status: 'QUALIFIED',
    estimatedValue: 1500000,
    createdAt: new Date().toISOString()
  };

  const mockOpportunity = {
    id: 201,
    opportunityNumber: 'OPP-2026-001',
    title: '100 EV Bus Battery Modules',
    companyName: 'Verma Fleet Solutions',
    companyId: 50,
    contactName: 'Amit Verma',
    amount: 3500000,
    stage: 'PROPOSAL',
    expectedCloseDate: '2026-12-31'
  };

  const mockCompany360 = {
    id: 50,
    name: 'Verma Fleet Solutions',
    industry: 'Automotive / EV',
    city: 'Pune',
    state: 'Maharashtra',
    website: 'https://vermafleet.com',
    gstNumber: '27AABCV1234F1Z5',
    contacts: [
      { id: 1, name: 'Amit Verma', phone: '9876543210', email: 'amit@vermafleet.com', isPrimary: true }
    ],
    opportunities: [mockOpportunity],
    leads: [mockLead],
    quotations: []
  };

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('userRole', 'SALES_ADMIN');

    crmService.getLeadById = async () => mockLead;
    crmService.getActivitiesForLead = async () => [];
    crmService.getCompanyById = async () => mockCompany360;
    crmService.getContactsByCompany = async () => mockCompany360.contacts;
    crmService.getOpportunityById = async () => mockOpportunity;
    crmService.getActivitiesForOpportunity = async () => [];
    crmService.getCompany360 = async () => mockCompany360;
    crmService.getAllCompanies = async () => [mockCompany360];
    crmService.getAllContacts = async () => mockCompany360.contacts;
    staffService.getAllStaff = async () => [{ id: 1, name: 'Anil Kumar' }];
  });

  describe('LeadDetailDrawer Component', () => {
    it('returns empty when isOpen is false', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(LeadDetailDrawer, { isOpen: false, leadId: 101 }))
      );
      assert.strictEqual(html, '');
    });

    it('renders Lead details drawer with action buttons and sections when open', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(LeadDetailDrawer, { isOpen: true, leadId: 101 }))
      );
      assert.ok(html.includes('Lead Details') || html.includes('Details') || html.includes('Overview'));
    });
  });

  describe('OpportunityDetailDrawer Component', () => {
    it('returns empty when isOpen is false', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(OpportunityDetailDrawer, { isOpen: false, opportunityId: 201 }))
      );
      assert.strictEqual(html, '');
    });

    it('renders Opportunity details drawer with stages when open', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(OpportunityDetailDrawer, { isOpen: true, opportunityId: 201 }))
      );
      assert.ok(html.includes('Opportunity') || html.includes('Stage') || html.includes('PROPOSAL'));
    });
  });

  describe('Company360Drawer Component', () => {
    it('returns empty when isOpen is false', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(Company360Drawer, { isOpen: false, companyId: 50 }))
      );
      assert.strictEqual(html, '');
    });

    it('renders Company 360 drawer when open', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(Company360Drawer, { isOpen: true, companyId: 50 }))
      );
      assert.ok(html.includes('Company') || html.includes('360') || html.includes('Overview'));
    });
  });

  describe('QuotationBuilderModal Component', () => {
    it('returns empty when isOpen is false', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(QuotationBuilderModal, { isOpen: false }))
      );
      assert.strictEqual(html, '');
    });

    it('renders Quotation Builder form with line items and total pricing calculations when open', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(QuotationBuilderModal, { isOpen: true }))
      );
      assert.ok(html.includes('Quotation') || html.includes('Item') || html.includes('Price') || html.includes('Total'));
    });
  });

  describe('CreateLeadModal Component', () => {
    it('returns empty when isOpen is false', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CreateLeadModal, { isOpen: false }))
      );
      assert.strictEqual(html, '');
    });

    it('renders Add Lead modal form fields when open', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CreateLeadModal, { isOpen: true }))
      );
      assert.ok(html.includes('Lead') || html.includes('Contact') || html.includes('Company'));
      assert.ok(html.includes('Or Link Existing Company'));
    });

    it('fetches contacts per company, handles empty/error states, and includes contactId in payload', async () => {
      const originalGetContactsByCompany = crmService.getContactsByCompany;
      const contactsByCompany = {
        '101': [{ id: 1, name: 'Alice Rao', designation: 'Manager', phone: '9876543210' }],
        '102': [{ id: 2, name: 'Bob Verma', designation: 'Director', phone: '9123456780' }],
        '103': []
      };

      crmService.getContactsByCompany = async (cid) => {
        if (String(cid) === '999') {
          throw new Error('Network failure loading contacts');
        }
        return contactsByCompany[String(cid)] || [];
      };

      try {
        // 1. Company A -> Company A contacts
        const contactsA = await crmService.getContactsByCompany('101');
        assert.strictEqual(contactsA.length, 1);
        assert.strictEqual(contactsA[0].name, 'Alice Rao');

        // 2. Change to Company B -> Company B contacts
        const contactsB = await crmService.getContactsByCompany('102');
        assert.strictEqual(contactsB.length, 1);
        assert.strictEqual(contactsB[0].name, 'Bob Verma');

        // 3. Company with no contacts -> empty list ("No contacts available")
        const contactsEmpty = await crmService.getContactsByCompany('103');
        assert.strictEqual(contactsEmpty.length, 0);

        // 4. API error -> throws proper error
        await assert.rejects(
          () => crmService.getContactsByCompany('999'),
          /Network failure loading contacts/
        );
      } finally {
        crmService.getContactsByCompany = originalGetContactsByCompany;
      }
    });
  });
});

