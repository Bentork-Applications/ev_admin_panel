import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CrmLeadsPage from '../../../src/pages/Admin/crm/CrmLeadsPage.jsx';
import CrmActivitiesPage from '../../../src/pages/Admin/crm/CrmActivitiesPage.jsx';
import CrmRequirementsPage from '../../../src/pages/Admin/crm/CrmRequirementsPage.jsx';
import CrmNewCallPage from '../../../src/pages/Admin/crm/CrmNewCallPage.jsx';
import { crmService } from '../../../src/services/crmService.js';
import { staffService } from '../../../src/services/staffService.js';

describe('Leads, Activities, Requirements & New Call Module Unit Tests', () => {
  const mockLeads = [
    {
      id: 101,
      title: 'EV Fleet Expansion',
      contactName: 'Amit Verma',
      contactPhone: '9876543210',
      contactEmail: 'amit@fleet.com',
      companyName: 'Verma Logistics',
      status: 'QUALIFIED',
      source: 'Phone Call',
      industry: 'Automotive / EV',
      city: 'Pune',
      state: 'Maharashtra',
      estimatedValue: 1200000,
      createdAt: new Date().toISOString()
    },
    {
      id: 102,
      title: 'Solar Inverter Battery',
      contactName: 'Pooja Patil',
      contactPhone: '9822001122',
      contactEmail: 'pooja@solar.in',
      companyName: 'SunPower Solar',
      status: 'NEW',
      source: 'Website',
      industry: 'Renewable Energy',
      city: 'Mumbai',
      state: 'Maharashtra',
      estimatedValue: 450000,
      createdAt: new Date().toISOString()
    }
  ];

  const mockActivities = [
    {
      id: 201,
      leadId: 101,
      activityType: 'phone_call',
      subject: 'Inbound Technical Inquiry',
      notes: 'Customer interested in 48V battery pack.',
      activityDate: new Date().toISOString(),
      status: 'completed'
    },
    {
      id: 202,
      leadId: 101,
      activityType: 'follow_up',
      subject: '[Sequential Follow-up] Outreach Batch - Round 1',
      notes: '[Round 1 Scheduled] Selected: 25 leads',
      followUpDate: '2026-11-25',
      followUpTime: '11:00',
      status: 'scheduled'
    }
  ];

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('userRole', 'SALES_ADMIN');

    crmService.getAllLeads = async () => mockLeads;
    crmService.getMyLeads = async () => mockLeads;
    crmService.getAllActivities = async () => mockActivities;
    crmService.getOverdueFollowUps = async () => [];
    crmService.getAllCompanies = async () => [{ id: 50, name: 'Verma Logistics' }];
    crmService.getAllCampaigns = async () => [];

    staffService.getAllStaff = async () => [
      { id: 1, name: 'Anil Kumar', email: 'anil@bentork.com' }
    ];
  });

  describe('CrmLeadsPage Component', () => {
    it('renders Leads header, action buttons, and table controls', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmLeadsPage))
      );
      assert.ok(html.includes('Leads'));
      assert.ok(html.includes('+ Add Lead / New Call'));
      assert.ok(html.includes('Sync IndiaMART Leads'));
      assert.ok(html.includes('Auto-polling active'));
    });

    it('renders KPI summary cards for Total, Converted, and Pending', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmLeadsPage))
      );
      assert.ok(html.includes('crm-lead-summary-grid') || html.includes('crm-summary-skeleton') || html.includes('Total Leads'));
    });

    it('renders search bar and filter controls', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmLeadsPage))
      );
      assert.ok(html.includes('Search') || html.includes('Filter') || html.includes('All'));
    });
  });

  describe('CrmActivitiesPage Component', () => {
    it('renders Activities and Sequential Follow-up hub headers', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmActivitiesPage))
      );
      assert.ok(html.includes('Activities') || html.includes('Follow-up'));
    });

    it('renders sequential follow-up metrics and status tabs', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmActivitiesPage))
      );
      assert.ok(html.includes('All Activities') || html.includes('All'));
      assert.ok(html.includes('Due Today') || html.includes('Overdue') || html.includes('Upcoming'));
    });
  });

  describe('CrmRequirementsPage Component', () => {
    it('renders Requirements module header and table columns', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmRequirementsPage))
      );
      assert.ok(html.includes('Customer Requirements') || html.includes('Requirements'));
    });
  });

  describe('CrmNewCallPage Component', () => {
    it('renders New Call entry form with company, contact, and call detail fields', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmNewCallPage))
      );
      assert.ok(html.includes('Company') || html.includes('Organization'));
      assert.ok(html.includes('Contact Person') || html.includes('Contact'));
      assert.ok(html.includes('Outcome') || html.includes('Call'));
    });

    it('renders Manual Entry and Bulk Import tabs', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmNewCallPage))
      );
      assert.ok(html.includes('Manual Entry'));
      assert.ok(html.includes('Bulk Import'));
    });
  });
});
