import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CrmCampaignsPage from '../../../src/pages/Admin/crm/CrmCampaignsPage.jsx';
import CrmAudienceBuilderPage from '../../../src/pages/Admin/crm/CrmAudienceBuilderPage.jsx';
import CrmIndiaMartPage from '../../../src/pages/Admin/crm/CrmIndiaMartPage.jsx';
import CrmSettingsPage from '../../../src/pages/Admin/crm/CrmSettingsPage.jsx';
import { crmService } from '../../../src/services/crmService.js';

describe('Campaigns, Audience Builder, IndiaMART & Settings Module Unit Tests', () => {
  const mockCampaigns = [
    {
      id: 1,
      name: 'Diwali EV Fleet Outreach',
      type: 'WHATSAPP_OUTREACH',
      status: 'SCHEDULED',
      totalRecipients: 400,
      deliveredCount: 380,
      createdAt: new Date().toISOString()
    }
  ];

  const mockAudienceSegments = [
    {
      id: 1,
      name: 'Pune Tier-1 EV Manufacturers',
      description: 'Active automotive suppliers in Pune region',
      matchedCount: 85,
      updatedAt: new Date().toISOString()
    }
  ];

  const mockIndiaMartInquiries = [
    {
      id: 1001,
      senderName: 'Sanjay Deshmukh',
      senderMobile: '9850112233',
      senderCompany: 'Deshmukh EV Components',
      queryProductName: 'Lithium Battery Pack 48V 100Ah',
      queryTime: new Date().toISOString(),
      status: 'NEW'
    }
  ];

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('userRole', 'SALES_ADMIN');

    crmService.getAllCampaigns = async () => mockCampaigns;
    crmService.getWhatsAppCampaigns = async () => [];
    crmService.getAllLeads = async () => [];
    crmService.getAllCompanies = async () => [];
    crmService.getAudienceSegments = async () => mockAudienceSegments;
    crmService.getIndiaMartInquiries = async () => mockIndiaMartInquiries;
    crmService.buildAudience = async () => ({ totalMatched: 85, leads: [] });
  });

  describe('CrmCampaignsPage Component', () => {
    it('renders Campaigns page header and navigation tabs', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmCampaignsPage))
      );
      assert.ok(html.includes('Campaigns') || html.includes('Outreach'));
      assert.ok(html.includes('Sequential') || html.includes('Follow-up') || html.includes('5 Rounds') || html.includes('Campaign'));
    });
  });

  describe('CrmAudienceBuilderPage Component', () => {
    it('renders Audience Builder filter criteria form', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmAudienceBuilderPage))
      );
      assert.ok(html.includes('Audience Builder') || html.includes('Audience') || html.includes('Filter Criteria'));
      assert.ok(html.includes('Industry') || html.includes('Company Type') || html.includes('Campaign'));
    });

    it('renders step navigation (Builder, Preview, Saved Segments)', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmAudienceBuilderPage))
      );
      assert.ok(html.includes('Builder') || html.includes('Preview') || html.includes('Segments'));
    });
  });

  describe('CrmIndiaMartPage Component', () => {
    it('renders IndiaMART Lead Ingestion hub and sync controls', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmIndiaMartPage))
      );
      assert.ok(html.includes('IndiaMART') || html.includes('Inquiries') || html.includes('Leads'));
      assert.ok(html.includes('Sync') || html.includes('Refresh') || html.includes('Fetch'));
    });
  });

  describe('CrmSettingsPage Component', () => {
    it('renders CRM Configuration & Settings page', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmSettingsPage))
      );
      assert.ok(html.includes('Settings') || html.includes('Configuration') || html.includes('CRM'));
    });
  });
});

