import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { crmService } from '../../../src/services/crmService.js';
import { staffService } from '../../../src/services/staffService.js';
import { apiClient } from '../../../src/services/apiClient.js';

describe('crmService - Sales CRM API Layer', () => {
  let capturedCalls = [];

  beforeEach(() => {
    capturedCalls = [];
    apiClient.get = async (url) => {
      capturedCalls.push({ method: 'GET', url });
      return { success: true, url };
    };
    apiClient.post = async (url, data) => {
      capturedCalls.push({ method: 'POST', url, data });
      return { success: true, url, data };
    };
    apiClient.put = async (url, data) => {
      capturedCalls.push({ method: 'PUT', url, data });
      return { success: true, url, data };
    };
    apiClient.delete = async (url) => {
      capturedCalls.push({ method: 'DELETE', url });
      return { success: true, url };
    };
  });

  describe('Dashboard APIs', () => {
    it('calls getDashboardKPIs at GET /crm/dashboard/kpis', async () => {
      await crmService.getDashboardKPIs();
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/crm/dashboard/kpis');
    });
  });

  describe('Lead Management APIs', () => {
    it('fetches all leads via GET /crm/leads/all', async () => {
      await crmService.getAllLeads();
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/crm/leads/all');
    });

    it('fetches user leads via GET /crm/leads/my-leads', async () => {
      await crmService.getMyLeads();
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/crm/leads/my-leads');
    });

    it('fetches single lead by ID via GET /crm/leads/{id}', async () => {
      await crmService.getLeadById(42);
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/crm/leads/42');
    });

    it('creates lead via POST /crm/leads/create with payload', async () => {
      const payload = { contactName: 'Rahul Patil', contactPhone: '9876543210', source: 'Website' };
      await crmService.createLead(payload);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/crm/leads/create');
      assert.deepStrictEqual(capturedCalls[0].data, payload);
    });

    it('updates lead status via PUT /crm/leads/{id}/status with status object', async () => {
      await crmService.updateLeadStatus(42, 'QUALIFIED');
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/crm/leads/42/status');
      assert.deepStrictEqual(capturedCalls[0].data, { status: 'QUALIFIED' });
    });

    it('converts lead to opportunity via PUT /crm/leads/{id}/convert', async () => {
      await crmService.convertLeadToOpportunity(42);
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/crm/leads/42/convert');
    });

    it('searches lead by phone via GET /crm/leads/search?phone={phone}', async () => {
      await crmService.searchLeadsByPhone('9876543210');
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/crm/leads/search?phone=9876543210');
    });

    it('submits lead lost request with clean LostRequestDTO payload (without overwriting lostReason with empty notes)', async () => {
      await crmService.requestLeadLost(42, { reason: 'Competitor selected', notes: 'Lower price' });
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/crm/leads/42/lost-request');
      assert.strictEqual(capturedCalls[0].data.lostReason, 'Competitor selected - Lower price');
      assert.strictEqual(capturedCalls[0].data.notes, undefined);
    });

    it('submits opportunity lost request via POST /crm/opportunities/{id}/lost-request without falling back to /stage', async () => {
      await crmService.requestOpportunityLost(13, { reason: 'Price too high', notes: '' });
      assert.strictEqual(capturedCalls.length, 1);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/crm/opportunities/13/lost-request');
      assert.deepStrictEqual(capturedCalls[0].data, { lostReason: 'Price too high' });
    });

    it('approves lead lost via PUT /crm/leads/{id}/approve-lost', async () => {
      await crmService.approveLeadLost(42, { adminNotes: 'Approved lead loss' });
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.ok(capturedCalls[0].url.includes('/crm/leads/42/approve-lost'));
      assert.strictEqual(capturedCalls[0].data.adminNotes, 'Approved lead loss');
    });

    it('revokes lead lost via PUT /crm/leads/{id}/revoke-lost', async () => {
      await crmService.revokeLeadLost(42, { adminNotes: 'Revoke and retry' });
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.ok(capturedCalls[0].url.includes('/crm/leads/42/revoke-lost'));
      assert.strictEqual(capturedCalls[0].data.adminNotes, 'Revoke and retry');
    });

    it('fetches overdue follow-ups via GET /crm/leads/overdue-followups', async () => {
      await crmService.getOverdueFollowUps();
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/crm/leads/overdue-followups');
    });
  });

  describe('Company and Contact APIs', () => {
    it('fetches companies via GET /crm/companies/all', async () => {
      await crmService.getAllCompanies();
      assert.strictEqual(capturedCalls[0].url, '/crm/companies/all');
    });

    it('fetches company 360 view via GET /crm/companies/{id}/360', async () => {
      await crmService.getCompany360(101);
      assert.strictEqual(capturedCalls[0].url, '/crm/companies/101/360');
    });

    it('creates company via POST /crm/companies/create', async () => {
      const company = { name: 'Tata AutoComp', industry: 'Automotive / EV' };
      await crmService.createCompany(company);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/crm/companies/create');
      assert.deepStrictEqual(capturedCalls[0].data, company);
    });

    it('creates contact via POST /crm/contacts/create', async () => {
      const contact = { name: 'Anand Sharma', phone: '9822001122', companyId: 101 };
      await crmService.createContact(contact);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/crm/contacts/create');
      assert.deepStrictEqual(capturedCalls[0].data, contact);
    });

    it('searches contacts by phone via GET /crm/contacts/search?phone={phone}', async () => {
      await crmService.searchContactByPhone('9822001122');
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/crm/contacts/search?phone=9822001122');
    });

    it('updates contact via PUT /crm/contacts/{id}/update', async () => {
      const updated = { name: 'Anand Sharma Updated', phone: '9822001122', designation: 'Director' };
      await crmService.updateContact(55, updated);
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/crm/contacts/55/update');
      assert.deepStrictEqual(capturedCalls[0].data, updated);
    });

    it('deletes contact via DELETE /crm/contacts/{id}', async () => {
      await crmService.deleteContact(55);
      assert.strictEqual(capturedCalls[0].method, 'DELETE');
      assert.strictEqual(capturedCalls[0].url, '/crm/contacts/55');
    });
  });

  describe('Opportunity and Quotation APIs', () => {
    it('fetches all opportunities via GET /crm/opportunities/all', async () => {
      await crmService.getAllOpportunities();
      assert.strictEqual(capturedCalls[0].url, '/crm/opportunities/all');
    });

    it('updates opportunity stage via PUT /crm/opportunities/{id}/stage', async () => {
      const stageData = { stage: 'PROPOSAL' };
      await crmService.updateOpportunityStage(15, stageData);
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/crm/opportunities/15/stage');
      assert.deepStrictEqual(capturedCalls[0].data, stageData);
    });

    it('submits opportunity lost request with combined lostReason and does not send empty notes alias', async () => {
      await crmService.requestOpportunityLost(13, { reason: 'Price too high', notes: 'Budget limitation' });
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/crm/opportunities/13/lost-request');
      assert.deepStrictEqual(capturedCalls[0].data, { lostReason: 'Price too high - Budget limitation' });
    });

    it('propagates lost-request errors directly without falling back to admin-only /stage endpoint', async () => {
      apiClient.post = async () => {
        const err = new Error('Lost reason is required');
        err.status = 400;
        throw err;
      };
      await assert.rejects(
        () => crmService.requestOpportunityLost(13, { reason: 'Price too high' }),
        /Lost reason is required/
      );
      assert.strictEqual(capturedCalls.length, 0, 'Must not fall back to PUT /stage');
    });

    it('approves opportunity lost via PUT /crm/opportunities/{id}/approve-lost', async () => {
      await crmService.approveOpportunityLost(13, { adminNotes: 'Confirmed loss' });
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.ok(capturedCalls[0].url.includes('/crm/opportunities/13/approve-lost'));
      assert.strictEqual(capturedCalls[0].data.adminNotes, 'Confirmed loss');
    });

    it('revokes opportunity lost via PUT /crm/opportunities/{id}/revoke-lost', async () => {
      await crmService.revokeOpportunityLost(13, { adminNotes: 'Customer reopened requirement' });
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.ok(capturedCalls[0].url.includes('/crm/opportunities/13/revoke-lost'));
      assert.strictEqual(capturedCalls[0].data.adminNotes, 'Customer reopened requirement');
    });

    it('fetches quotations via GET /crm/quotations/all', async () => {
      await crmService.getAllQuotations();
      assert.strictEqual(capturedCalls[0].url, '/crm/quotations/all');
    });

    it('creates quotation via POST /crm/quotations/create', async () => {
      const quote = { quotationNumber: 'QT-2026-001', totalAmount: 450000 };
      await crmService.createQuotation(quote);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/crm/quotations/create');
      assert.deepStrictEqual(capturedCalls[0].data, quote);
    });

    it('sends quotation via PUT /crm/quotations/{id}/send', async () => {
      await crmService.sendQuotation(8);
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/crm/quotations/8/send');
    });

    it('accepts quotation via PUT /crm/quotations/{id}/accept', async () => {
      await crmService.acceptQuotation(8);
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/crm/quotations/8/accept');
    });

    it('rejects quotation via PUT /crm/quotations/{id}/reject', async () => {
      await crmService.rejectQuotation(8);
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/crm/quotations/8/reject');
    });
  });

  describe('Campaigns & 5-Round Sequential Follow-Up APIs', () => {
    it('fetches campaigns via GET /crm/campaigns', async () => {
      await crmService.getAllCampaigns();
      assert.strictEqual(capturedCalls[0].url, '/crm/campaigns');
    });

    it('updates campaign via standard verified PUT /crm/campaigns/{id}', async () => {
      const updateData = { name: 'Batch 2026 Follow-up', status: 'SCHEDULED' };
      await crmService.updateCampaign(12, updateData);
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/crm/campaigns/12');
      assert.deepStrictEqual(capturedCalls[0].data, updateData);
    });

    it('logs activity via POST /crm/activities/log', async () => {
      const act = { leadId: 42, activityType: 'follow_up', subject: 'Call Scheduled' };
      await crmService.logActivity(act);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/crm/activities/log');
      assert.deepStrictEqual(capturedCalls[0].data, act);
    });

    it('fetches activities for specific lead via GET /crm/activities/lead/{leadId}', async () => {
      await crmService.getActivitiesForLead(42);
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/crm/activities/lead/42');
    });

    it('records payment via POST /crm/orders/{id}/payments with full payment metadata', async () => {
      const payment = { amount: 50000, paymentMethod: 'NEFT', referenceNumber: 'TXN-999', notes: 'Advance' };
      await crmService.recordOrderPayment(77, payment);
      assert.strictEqual(capturedCalls[0].method, 'POST');
      assert.strictEqual(capturedCalls[0].url, '/crm/orders/77/payments');
      assert.deepStrictEqual(capturedCalls[0].data, payment);
    });

    it('fetches lead-revenue trend and current sales target from backend analytics/targets APIs', async () => {
      await crmService.getLeadRevenueTrend('monthly');
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/crm/analytics/lead-revenue-trend?period=monthly');

      await crmService.getCurrentSalesTarget();
      assert.strictEqual(capturedCalls[1].method, 'GET');
      assert.strictEqual(capturedCalls[1].url, '/crm/targets/current');
    });

    it('calls correct AdminAuthController endpoints for staff role update and signup', async () => {
      await staffService.updateStaffRole(10, 'SALES_ADMIN');
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/admin/update-role');
      assert.deepStrictEqual(capturedCalls[0].data, { adminId: 10, role: 'SALES_ADMIN' });

      await staffService.registerStaff({ email: 'sales@bentork.in' });
      assert.strictEqual(capturedCalls[1].method, 'POST');
      assert.strictEqual(capturedCalls[1].url, '/admin/signup');

      await staffService.getCrmStaff({ role: 'SALES_ADMIN' });
      assert.strictEqual(capturedCalls[2].method, 'GET');
      assert.strictEqual(capturedCalls[2].url, '/crm/staff?role=SALES_ADMIN');
    });

    it('calls Lead, Opportunity, and Quotation update and delete endpoints cleanly', async () => {
      await crmService.updateLead(11, { companyName: 'Bentork EV' });
      assert.strictEqual(capturedCalls[0].method, 'PUT');
      assert.strictEqual(capturedCalls[0].url, '/crm/leads/11');

      await crmService.deleteLead(11);
      assert.strictEqual(capturedCalls[1].method, 'DELETE');
      assert.strictEqual(capturedCalls[1].url, '/crm/leads/11');

      await crmService.updateOpportunity(22, { title: 'Updated Deal' });
      assert.strictEqual(capturedCalls[2].method, 'PUT');
      assert.strictEqual(capturedCalls[2].url, '/crm/opportunities/22');

      await crmService.deleteOpportunity(22);
      assert.strictEqual(capturedCalls[3].method, 'DELETE');
      assert.strictEqual(capturedCalls[3].url, '/crm/opportunities/22');

      await crmService.updateQuotation(33, { discount: 500 });
      assert.strictEqual(capturedCalls[4].method, 'PUT');
      assert.strictEqual(capturedCalls[4].url, '/crm/quotations/33');

      await crmService.deleteQuotation(33);
      assert.strictEqual(capturedCalls[5].method, 'DELETE');
      assert.strictEqual(capturedCalls[5].url, '/crm/quotations/33');
    });

    it('fetches order payment history and my admin notifications', async () => {
      await crmService.getOrderPayments(44);
      assert.strictEqual(capturedCalls[0].method, 'GET');
      assert.strictEqual(capturedCalls[0].url, '/crm/orders/44/payments');

      await crmService.getMyAdminNotifications(7);
      assert.strictEqual(capturedCalls[1].method, 'GET');
      assert.strictEqual(capturedCalls[1].url, '/admin/notifications/my');
    });

    it('normalizes paged IndiaMART leads responses', async () => {
      apiClient.get = async (url) => {
        capturedCalls.push({ method: 'GET', url });
        return { content: [{ id: 1, source: 'INDIAMART' }] };
      };
      const leads = await crmService.getIndiaMartLeads({ paged: true, page: 0, size: 10 });
      assert.strictEqual(capturedCalls[0].url, '/crm/indiamart/leads?paged=true&page=0&size=10');
      assert.strictEqual(leads.length, 1);
      assert.strictEqual(leads[0].id, 1);
    });

    it('detects existing Lead-linked contact via normalized phone (+91) or case-insensitive email in findExistingContact', async () => {
      apiClient.get = async (url) => {
        capturedCalls.push({ method: 'GET', url });
        if (url.startsWith('/crm/contacts/search')) return null;
        if (url === '/crm/contacts/all') return [];
        if (url === '/crm/leads/all') {
          return [
            {
              id: 55,
              contactName: 'Existing Lead User',
              contactPhone: '+91 8686011001',
              contactEmail: 'sj020420@gmail.com',
              companyName: 'Bentork Test'
            }
          ];
        }
        return [];
      };

      const foundByPhone = await crmService.findExistingContact({ phone: '8686011001', email: 'SJ020420@GMAIL.COM' });
      assert.strictEqual(foundByPhone.leadId, 55);
      assert.strictEqual(foundByPhone.isLeadMatch, true);
      assert.strictEqual(foundByPhone.email, 'sj020420@gmail.com');

      const foundByEmailOnly = await crmService.findExistingContact({ phone: '', email: '  SJ020420@GMAIL.COM ' });
      assert.strictEqual(foundByEmailOnly.leadId, 55);
    });

    it('combines lost reason and notes cleanly in requestLeadLost and requestOpportunityLost', async () => {
      await crmService.requestLeadLost(10, { reason: 'Price too high', notes: 'Competitor offered 10% less' });
      assert.strictEqual(capturedCalls[0].url, '/crm/leads/10/lost-request');
      assert.strictEqual(capturedCalls[0].data.lostReason, 'Price too high - Competitor offered 10% less');

      await crmService.requestOpportunityLost(20, { lostReason: 'Budget issue' });
      assert.strictEqual(capturedCalls[1].url, '/crm/opportunities/20/lost-request');
      assert.strictEqual(capturedCalls[1].data.lostReason, 'Budget issue');
    });

    it('unwraps content/data arrays in getOrderPayments and falls back on 404 in getMyAdminNotifications', async () => {
      apiClient.get = async (url) => {
        capturedCalls.push({ method: 'GET', url });
        if (url === '/crm/orders/77/payments') return { content: [{ id: 1, amount: 5000 }] };
        if (url === '/admin/notifications/my') {
          const err = new Error('Not Found');
          err.status = 404;
          throw err;
        }
        if (url === '/admin/notifications/9') return { data: [{ id: 2, message: 'Fallback' }] };
        return [];
      };

      const payments = await crmService.getOrderPayments(77);
      assert.strictEqual(payments.length, 1);
      assert.strictEqual(payments[0].amount, 5000);

      const notifs = await crmService.getMyAdminNotifications(9);
      assert.strictEqual(notifs.length, 1);
      assert.strictEqual(notifs[0].id, 2);
    });
  });

  describe('Error handling & API Rejections', () => {
    it('propagates API client errors cleanly to caller', async () => {
      apiClient.get = async () => {
        throw new Error('500 Internal Server Error');
      };

      await assert.rejects(async () => {
        await crmService.getAllLeads();
      }, /500 Internal Server Error/);
    });
  });
});
