import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { RefundService } from './refund.service';
import { RefundRequestStatus } from '../../shared/models/refund';
import { environment } from '../../../environments/environment';

describe('RefundService', () => {
  let service: RefundService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.baseUrl}/refunds`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [RefundService],
    });
    service = TestBed.inject(RefundService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('create', () => {
    it('should call POST /refunds with request body', () => {
      const request = { orderItemId: 1, reason: 'Defective product' };
      const mockResponse = {
        payload: { id: 1, status: RefundRequestStatus.PENDING, refundAmount: 100 },
        success: true,
      };

      service.create(request as any).subscribe(result => {
        expect(result.status).toBe(RefundRequestStatus.PENDING);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(request);
      req.flush(mockResponse);
    });
  });

  describe('getMyRequests', () => {
    it('should call GET /refunds/my-requests and return pageable result', () => {
      const mockResponse = {
        payload: { content: [{ id: 1, status: RefundRequestStatus.PENDING }], totalPages: 1, number: 0, totalElements: 1 },
        success: true,
      };

      service.getMyRequests({ pageNumber: 0, pageSize: 10 }).subscribe(result => {
        expect(result.content.length).toBe(1);
      });

      const req = httpMock.expectOne(r => r.url.includes('/refunds/my-requests'));
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('approve', () => {
    it('should call PATCH /refunds/:id/approve with storeId param', () => {
      const refundId = 5;
      const storeId = 10;
      const mockResponse = {
        payload: { id: refundId, status: RefundRequestStatus.REFUNDED },
        success: true,
      };

      service.approve(refundId, storeId).subscribe(result => {
        expect(result.status).toBe(RefundRequestStatus.REFUNDED);
      });

      const req = httpMock.expectOne(r =>
        r.urlWithParams.includes(`/refunds/${refundId}/approve?storeId=${storeId}`)
      );
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('reject', () => {
    it('should call PATCH /refunds/:id/reject with storeId and rejection reason', () => {
      const refundId = 5;
      const storeId = 10;
      const rejectRequest = { rejectionReason: 'Item was used' };
      const mockResponse = {
        payload: { id: refundId, status: RefundRequestStatus.REJECTED, rejectionReason: 'Item was used' },
        success: true,
      };

      service.reject(refundId, storeId, rejectRequest).subscribe(result => {
        expect(result.status).toBe(RefundRequestStatus.REJECTED);
      });

      const req = httpMock.expectOne(r =>
        r.url.includes(`/refunds/${refundId}/reject`)
      );
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual(rejectRequest);
      req.flush(mockResponse);
    });
  });

  describe('getStoreRequests', () => {
    it('should call GET /refunds/store/:storeId with pagination params', () => {
      const storeId = 10;
      const mockResponse = {
        payload: { content: [], totalPages: 0, number: 0, totalElements: 0 },
        success: true,
      };

      service.getStoreRequests(storeId, { pageNumber: 0, pageSize: 10 }).subscribe();

      const req = httpMock.expectOne(r => r.url.includes(`/refunds/store/${storeId}`));
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });
});
