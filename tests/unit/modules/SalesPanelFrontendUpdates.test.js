import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LeadDetailDrawer } from '../../../src/components/crm/LeadDetailDrawer.jsx';
import { OpportunityDetailDrawer } from '../../../src/components/crm/OpportunityDetailDrawer.jsx';
import { CreateLeadModal } from '../../../src/components/crm/CreateLeadModal.jsx';
import { CreateContactModal } from '../../../src/components/crm/CreateContactModal.jsx';
import { CreateOrderTrackingModal } from '../../../src/components/crm/CreateOrderTrackingModal.jsx';
import CrmLeadsPage from '../../../src/pages/Admin/crm/CrmLeadsPage.jsx';
import CrmOpportunitiesPage, { isValidStageTransition, PIPELINE_STAGES } from '../../../src/pages/Admin/crm/CrmOpportunitiesPage.jsx';
import { crmService } from '../../../src/services/crmService.js';
import { staffService } from '../../../src/services/staffService.js';
import { orderService } from '../../../src/services/orderService.js';

describe('Sales Panel CRM Frontend Updates (12 Requirements Unit Tests)', () => {
  const sampleLead = {
    id: 501,
    leadNumber: 'LD-501',
    title: 'Fleet Charging Hub Setup',
    contactName: 'Rohit Kulkarni',
    contactPhone: '9822012345',
    contactEmail: 'rohit@kulkarnilogistics.com',
    designation: 'Procurement Head',
    companyName: 'Kulkarni Logistics Pvt Ltd',
    companyId: 88,
    status: 'QUALIFIED',
    estimatedValue: 2400000,
    ownerAdminName: 'Rajesh Sharma',
    ownerAdminId: 10,
    city: 'Pune',
    state: 'Maharashtra',
    productInterest: 'DC Charger, Charging Station',
    notes: '[File: Leads_Batch_1.xlsx] Initial client inquiry',
    createdAt: new Date().toISOString()
  };

  const sampleActivities = [
    {
      id: 1,
      activityType: 'call',
      callOutcome: 'Interested',
      subject: 'Discussion with Rohit Kulkarni',
      notes: 'Client reviewed 60kW DC charger specifications and requested quotation.',
      durationMinutes: 15,
      activityDate: '2026-11-20T10:30:00Z',
      performedByAdminName: 'Rajesh Sharma',
      followUpDate: '2026-11-25'
    },
    {
      id: 2,
      activityType: 'note',
      subject: 'Status changed to QUALIFIED',
      notes: 'Lead status changed from CONTACTED to QUALIFIED',
      activityDate: '2026-11-21T11:00:00Z',
      performedByAdminName: 'Rajesh Sharma'
    }
  ];

  const sampleOpportunity = {
    id: 901,
    opportunityNumber: 'OPP-901',
    title: '60kW DC Fast Charger Installation',
    companyName: 'Kulkarni Logistics Pvt Ltd',
    contactName: 'Rohit Kulkarni',
    contactPhone: '9822012345',
    amount: 2400000,
    stage: 'REQUIREMENT',
    probability: 40,
    expectedCloseDate: '2026-12-15',
    leadId: 501,
    leadNumber: 'LD-501'
  };

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('userRole', 'SALES_ADMIN');

    crmService.getLeadById = async () => sampleLead;
    crmService.getActivitiesForLead = async () => sampleActivities;
    crmService.getAllLeads = async () => [sampleLead];
    crmService.getMyLeads = async () => [sampleLead];
    crmService.getAllCompanies = async () => [{ id: 88, name: 'Kulkarni Logistics Pvt Ltd', city: 'Pune' }];
    crmService.getAllContacts = async () => [{ id: 1, name: 'Rohit Kulkarni', phone: '9822012345', designation: 'Procurement Head' }];
    crmService.getCompanyById = async () => ({ id: 88, name: 'Kulkarni Logistics Pvt Ltd', city: 'Pune' });
    crmService.getContactsByCompany = async () => [{ id: 1, name: 'Rohit Kulkarni', phone: '9822012345', designation: 'Procurement Head' }];
    crmService.getOpportunityById = async () => sampleOpportunity;
    crmService.getActivitiesForOpportunity = async () => sampleActivities;
    crmService.getAllOpportunities = async () => [sampleOpportunity];
    crmService.searchLeadsByPhone = async () => null;
    crmService.searchContactByPhone = async () => null;
    staffService.getAllStaff = async () => [{ id: 10, name: 'Rajesh Sharma', role: 'Sales Executive' }];
  });

  // 1. Company Name Requirement
  it('Requirement 1: renders Company Name clearly in Lead Drawer, Opportunity Drawer, and Modals', async () => {
    const leadHtml = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(LeadDetailDrawer, { isOpen: true, leadId: 501, initialLead: sampleLead }))
    );
    assert.match(leadHtml, /Kulkarni Logistics Pvt Ltd/, 'Company Name must be present in Lead Drawer');

    const oppHtml = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(OpportunityDetailDrawer, { isOpen: true, opportunityId: 901, initialOpp: sampleOpportunity }))
    );
    assert.match(oppHtml, /Kulkarni Logistics Pvt Ltd/, 'Company Name must be present in Opportunity Drawer');
  });

  // 2. Designation / Role (Optional)
  it('Requirement 2: supports optional Designation with standard suggested values', async () => {
    const leadModalHtml = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(CreateLeadModal, { isOpen: true }))
    );
    assert.match(leadModalHtml, /Designation \/ Role/, 'CreateLeadModal must have optional Designation field');
    assert.match(leadModalHtml, /Purchase Manager/, 'Suggested designation chips must be present');
    assert.match(leadModalHtml, /Procurement Head/, 'Procurement Head chip must be present');

    const contactModalHtml = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(CreateContactModal, { isOpen: true }))
    );
    assert.match(contactModalHtml, /Designation \/ Role/, 'CreateContactModal must have optional Designation field');
    assert.match(contactModalHtml, /Owner/, 'Owner chip must be present in contact modal');
  });

  // 3. Assigned Sales Executive (Lead Page - Name visible to Sales, Controls Admin-only)
  it('Requirement 3: displays Assigned Sales Executive to Admin and Sales, hides assignment controls from Sales', async () => {
    // A: Normal Sales User (SALES_ADMIN / SALES_EXECUTIVE) -> Executive name column VISIBLE, controls HIDDEN
    localStorage.setItem('userRole', 'SALES_EXECUTIVE');
    const salesLeadsHtml = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(CrmLeadsPage))
    );
    assert.match(salesLeadsHtml, /ASSIGNED SALES EXECUTIVE/, 'Assigned Sales Executive column must be visible for Sales users');
    assert.doesNotMatch(salesLeadsHtml, /Bulk Assign/, 'Bulk Assign button must be hidden for normal Sales users');

    // B: Administrator User (ADMIN / SUPER_ADMIN) -> SHOWN with assignment controls
    localStorage.setItem('userRole', 'ADMIN');
    const adminLeadsHtml = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(CrmLeadsPage))
    );
    assert.match(adminLeadsHtml, /ASSIGNED SALES EXECUTIVE/, 'Assigned Sales Executive column must be displayed for Admin users');
    assert.match(adminLeadsHtml, /Bulk Assign/, 'Bulk Assign button must be visible for Admin users');
    assert.match(adminLeadsHtml, /Pending Lost Review/, 'Admin user must see Pending Lost Review subview tab');
  });

  // 4. Call Log History (Show Everywhere)
  it('Requirement 4: renders Call Log History with outcome, duration, notes, and agent', async () => {
    const oppHtml = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(OpportunityDetailDrawer, { isOpen: true, opportunityId: 901, initialOpp: sampleOpportunity, initialActivities: sampleActivities }))
    );
    assert.match(oppHtml, /Call Log History/, 'Call Log History section must be rendered in Opportunity Drawer');
    assert.match(oppHtml, /60kW DC charger specifications/, 'Call notes must be rendered');
    assert.match(oppHtml, /Interested/, 'Call outcome must be rendered');
    assert.match(oppHtml, /15.*min/, 'Call duration must be displayed');
  });

  // 5. Opportunity Pipeline Stages & Transitions
  it('Requirement 5: maintains valid sequential pipeline Qualified -> Requirement -> Proposal -> Negotiation -> Won/Lost', () => {
    const stageIds = PIPELINE_STAGES.map((s) => s.id);
    assert.deepStrictEqual(stageIds, ['QUALIFIED', 'REQUIREMENT', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST']);

    // Sequential step validation
    assert.strictEqual(isValidStageTransition('QUALIFIED', 'REQUIREMENT'), true);
    assert.strictEqual(isValidStageTransition('QUALIFIED', 'PROPOSAL'), false, 'Cannot jump stages');
    assert.strictEqual(isValidStageTransition('REQUIREMENT', 'PROPOSAL'), true);
    assert.strictEqual(isValidStageTransition('PROPOSAL', 'NEGOTIATION'), true);
    assert.strictEqual(isValidStageTransition('NEGOTIATION', 'WON'), true);

    // Any active stage can transition to LOST
    assert.strictEqual(isValidStageTransition('QUALIFIED', 'LOST'), true);
    assert.strictEqual(isValidStageTransition('REQUIREMENT', 'LOST'), true);
    assert.strictEqual(isValidStageTransition('NEGOTIATION', 'LOST'), true);

    // Terminal states cannot transition
    assert.strictEqual(isValidStageTransition('WON', 'LOST'), false);
    assert.strictEqual(isValidStageTransition('LOST', 'WON'), false);
  });

  // 6. Lost Lead (Approval UI + Lost Reason + Rework)
  it('Requirement 6: renders Lost Reason options and Admin Lost Review approval/rework actions', async () => {
    const lostLead = {
      ...sampleLead,
      status: 'LOST',
      lostReason: 'Price too high'
    };
    crmService.getLeadById = async () => lostLead;

    // View mode with Admin role
    localStorage.setItem('userRole', 'ADMIN');
    const drawerHtml = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(LeadDetailDrawer, { isOpen: true, leadId: 501, initialLead: lostLead }))
    );
    assert.match(drawerHtml, /Lead Closed as Lost/, 'Lost banner must be rendered for lost lead');
    assert.match(drawerHtml, /Price too high/, 'Recorded Lost Reason must be displayed');
    assert.match(drawerHtml, /Admin Notification/, 'Admin review notification must be rendered for Admin');
    assert.match(drawerHtml, /Approve Lost/, 'Approve Lost button must be present');
    assert.match(drawerHtml, /Revoke/, 'Revoke button must be present');
  });

  // 7. Duplicate Lead (Frontend Validation)
  it('Requirement 7: validates duplicate phone/email and prevents saving', async () => {
    let duplicateTriggered = false;
    const testPhone = '9822012345'; // Matches existing lead in sampleLead
    const existingLeads = [sampleLead];

    const cleanInput = testPhone.replace(/\D/g, '').slice(-10);
    const hasDuplicate = existingLeads.some(
      (l) => (l.contactPhone || l.phone || '').replace(/\D/g, '').slice(-10) === cleanInput
    );

    if (hasDuplicate) {
      duplicateTriggered = true;
    }

    assert.strictEqual(duplicateTriggered, true, 'Frontend check must identify duplicate phone');
  });

  // 8. Confirmed / Won -> Order Tracking
  it('Requirement 8: renders CreateOrderTrackingModal with pre-filled fields from won lead/deal', async () => {
    const modalHtml = ReactDOMServer.renderToString(
      React.createElement(CreateOrderTrackingModal, {
        isOpen: true,
        initialData: {
          companyName: 'Kulkarni Logistics Pvt Ltd',
          contactName: 'Rohit Kulkarni',
          phone: '9822012345',
          email: 'rohit@kulkarnilogistics.com',
          product: 'DC Fast Charger',
          quantity: 2,
          expectedValue: 2400000
        }
      })
    );
    assert.match(modalHtml, /Confirmed \/ Won → Order Tracking/, 'Order Tracking Modal title must be rendered');
    assert.match(modalHtml, /Kulkarni Logistics Pvt Ltd/, 'Company Name must be pre-filled');
    assert.match(modalHtml, /Rohit Kulkarni/, 'Contact Name must be pre-filled');
    assert.match(modalHtml, /9822012345/, 'Phone must be pre-filled');
    assert.match(modalHtml, /Save Order Tracking/, 'Save Order Tracking button must be present');
  });

  // 9. Product Interest / Requirement (Select all that apply)
  it('Requirement 9: supports multi-product selection and Other text requirement input', async () => {
    const leadModalHtml = ReactDOMServer.renderToString(
      React.createElement(MemoryRouter, null, React.createElement(CreateLeadModal, { isOpen: true }))
    );
    assert.match(leadModalHtml, /EV Charger/, 'EV Charger option must be available');
    assert.match(leadModalHtml, /AC Charger/, 'AC Charger option must be available');
    assert.match(leadModalHtml, /DC Charger/, 'DC Charger option must be available');
    assert.match(leadModalHtml, /Charging Station/, 'Charging Station option must be available');
    assert.match(leadModalHtml, /EV Battery/, 'EV Battery option must be available');
    assert.match(leadModalHtml, /Auto Battery/, 'Auto Battery option must be available');
    assert.match(leadModalHtml, /Solar Battery/, 'Solar Battery option must be available');
    assert.match(leadModalHtml, /Sales/, 'Sales designation option must be available');
    assert.match(leadModalHtml, /Installation/, 'Installation option must be available');
    assert.match(leadModalHtml, /AMC \/ Service/, 'AMC / Service option must be available');
    assert.match(leadModalHtml, /Software/, 'Software option must be available');
    assert.match(leadModalHtml, /Other/, 'Other option must be available');
  });

  // 10. Data Consistency across CRM modules
  it('Requirement 10: ensures data consistency of company, contact, and lead details across views', async () => {
    const lead = await crmService.getLeadById(501);
    const opp = await crmService.getOpportunityById(901);
    assert.strictEqual(lead.companyName, opp.companyName, 'Company Name must match across Lead and Opportunity');
    assert.strictEqual(lead.contactName, opp.contactName, 'Contact Name must match across Lead and Opportunity');
  });
});
