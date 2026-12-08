import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { SequentialCampaignManager } from '../../../src/components/crm/sequential/SequentialCampaignManager.jsx';
import { SequentialLeadSelector } from '../../../src/components/crm/sequential/SequentialLeadSelector.jsx';
import { crmService } from '../../../src/services/crmService.js';

describe('Sequential 5-Round Follow-Up Engine Unit Tests', () => {
  const mockCampaign = {
    id: 12,
    name: 'Q4 5-Round Outreach',
    type: 'WHATSAPP_OUTREACH',
    status: 'SCHEDULED',
    fileName: 'q4_leads.xlsx',
    importedLeadIds: [101, 102, 103, 104, 105],
    totalImportedLeads: 5,
    description: JSON.stringify({
      isSequential: true,
      fileName: 'q4_leads.xlsx',
      rounds: {
        1: { roundNumber: 1, title: 'Round 1', status: 'COMPLETED', eligibleLeadIds: [101, 102, 103, 104, 105], selectedLeadIds: [101, 102, 103, 104] },
        2: { roundNumber: 2, title: 'Round 2', status: 'SCHEDULED', plannedDate: '2026-11-25', plannedTime: '10:00', eligibleLeadIds: [101, 102, 103, 104], selectedLeadIds: [101, 102, 103] },
        3: { roundNumber: 3, title: 'Round 3', status: 'WAITING', plannedDate: '2026-12-05', plannedTime: '11:00', eligibleLeadIds: [], selectedLeadIds: [] },
        4: { roundNumber: 4, title: 'Round 4', status: 'LOCKED', eligibleLeadIds: [], selectedLeadIds: [] },
        5: { roundNumber: 5, title: 'Round 5', status: 'LOCKED', eligibleLeadIds: [], selectedLeadIds: [] }
      }
    })
  };

  const mockLeads = [
    { id: 101, name: 'Anil Kulkarni', contactName: 'Anil Kulkarni', phone: '9822001101', contactPhone: '9822001101', company: 'Tata Motors', companyName: 'Tata Motors', city: 'Pune', state: 'Maharashtra', status: 'NEW' },
    { id: 102, name: 'Bharat Pawar', contactName: 'Bharat Pawar', phone: '9822001102', contactPhone: '9822001102', company: 'Bharat Forge', companyName: 'Bharat Forge', city: 'Pune', state: 'Maharashtra', status: 'CONTACTED' },
    { id: 103, name: 'Chetan Shah', contactName: 'Chetan Shah', phone: '9822001103', contactPhone: '9822001103', company: 'Shah Auto', companyName: 'Shah Auto', city: 'Ahmedabad', state: 'Gujarat', status: 'QUALIFIED' },
    { id: 104, name: 'Deepak Joshi', contactName: 'Deepak Joshi', phone: '9822001104', contactPhone: '9822001104', company: 'Joshi Engg', companyName: 'Joshi Engg', city: 'Bengaluru', state: 'Karnataka', status: 'NEW' },
    { id: 105, name: 'Eknath Shinde', contactName: 'Eknath Shinde', phone: '9822001105', contactPhone: '9822001105', company: 'Shinde Logistics', companyName: 'Shinde Logistics', city: 'Thane', state: 'Maharashtra', status: 'LOST' }
  ];

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('userRole', 'SALES_ADMIN');

    crmService.getAllCampaigns = async () => [mockCampaign];
    crmService.getAllLeads = async () => mockLeads;
    crmService.getWhatsAppCampaigns = async () => [];
  });

  describe('SequentialCampaignManager Component', () => {
    it('renders sequential follow-up manager layout with stepper and progress', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(SequentialCampaignManager))
      );
      assert.ok(html.includes('Round 1') || html.includes('Sequential') || html.includes('Follow-up'));
    });
  });

  describe('SequentialLeadSelector Component', () => {
    it('renders lead selector table with eligible leads count pill', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(SequentialLeadSelector, {
          roundNumber: 2,
          eligibleLeads: mockLeads.slice(0, 4),
          selectedLeadIds: [101, 102, 103],
          onSelectionChange: () => {},
          onSaveSelection: () => {}
        })
      );
      assert.ok(html.includes('Contact Selection'));
      assert.ok(html.includes('Selected'));
      assert.ok(html.includes('Anil Kulkarni'));
      assert.ok(html.includes('Tata Motors'));
    });

    it('renders search bar and filter dropdowns for Status, State, and City', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(SequentialLeadSelector, {
          roundNumber: 1,
          eligibleLeads: mockLeads,
          selectedLeadIds: [101, 102],
          onSelectionChange: () => {},
          onSaveSelection: () => {}
        })
      );
      assert.ok(html.includes('Search leads by name, company, phone, city...'));
      assert.ok(html.includes('All Statuses'));
      assert.ok(html.includes('All States'));
      assert.ok(html.includes('All Cities'));
    });

    it('renders quick selection action buttons (Select All, Deselect All, Invert)', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(SequentialLeadSelector, {
          roundNumber: 1,
          eligibleLeads: mockLeads,
          selectedLeadIds: [101],
          onSelectionChange: () => {},
          onSaveSelection: () => {}
        })
      );
      assert.ok(html.includes('Select All'));
      assert.ok(html.includes('Deselect All'));
      assert.ok(html.includes('Invert'));
    });

    it('renders completed badge when round is marked completed', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(SequentialLeadSelector, {
          roundNumber: 1,
          eligibleLeads: mockLeads,
          selectedLeadIds: [101, 102],
          isCompleted: true
        })
      );
      assert.ok(html.includes('COMPLETED'));
    });
  });
});
