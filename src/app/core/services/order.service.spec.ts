import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { OrderService } from './order.service';
import { OrderStatus } from '../../shared/models/order';
import { environment } from '../../../environments/environment';

describe('OrderService', () => {
  let service: OrderService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.baseUrl}/orders`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [OrderService],
    });
    service = TestBed.inject(OrderService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getMyOrders', () => {
    it('should call GET /orders/my-orders and return pageable result', () => {
      const mockResponse = {
        payload: { content: [{ id: 1, status: 'PAID' }], totalPages: 1, totalElements: 1, number: 0 },
        success: true,
      };

      service.getMyOrders({ pageNumber: 0, pageSize: 10 }).subscribe(result => {
        expect(result.content.length).toBe(1);
        expect(result.content[0].status).toBe('PAID');
      });

      const req = httpMock.expectOne(r => r.url.includes('/orders/my-orders'));
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should pass pagination params to the request', () => {
      const mockResponse = { payload: { content: [], totalPages: 0, totalElements: 0, number: 0 } };

      service.getMyOrders({ pageNumber: 2, pageSize: 5 }).subscribe();

      const req = httpMock.expectOne(r => r.url.includes('/orders/my-orders'));
      expect(req.request.params.get('pageNumber')).toBe('2');
      expect(req.request.params.get('pageSize')).toBe('5');
      req.flush(mockResponse);
    });
  });

  describe('cancel', () => {
    it('should call PUT /orders/:id/cancel', () => {
      const orderId = 42;
      const mockResponse = { payload: null, success: true };

      service.cancel(orderId).subscribe();

      const req = httpMock.expectOne(`${apiUrl}/${orderId}/cancel`);
      expect(req.request.method).toBe('PUT');
      req.flush(mockResponse);
    });
  });

  describe('updateSubOrderStatus', () => {
    it('should call PATCH /orders/sub-order/:id/status with correct params', () => {
      const subOrderId = 5;
      const storeId = 10;
      const mockResponse = { payload: { id: 5, status: OrderStatus.SHIPPED }, success: true };

      service.updateSubOrderStatus(subOrderId, OrderStatus.SHIPPED, storeId).subscribe(result => {
        expect(result.status).toBe(OrderStatus.SHIPPED);
      });

      const req = httpMock.expectOne(r =>
        r.url.includes(`/orders/sub-order/${subOrderId}/status`)
      );
      expect(req.request.method).toBe('PATCH');
      req.flush(mockResponse);
    });
  });

  describe('getById', () => {
    it('should call GET /orders/:id', () => {
      const orderId = 99;
      const mockResponse = { payload: { id: orderId, status: OrderStatus.DELIVERED }, success: true };

      service.getById(orderId).subscribe(result => {
        expect(result.id).toBe(orderId);
      });

      const req = httpMock.expectOne(`${apiUrl}/${orderId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('create', () => {
    it('should call POST /orders/create with request body', () => {
      const request = { addressId: 1, items: [] };
      const mockResponse = { payload: { id: 1, status: OrderStatus.PENDING }, success: true };

      service.create(request as any).subscribe(result => {
        expect(result.id).toBe(1);
      });

      const req = httpMock.expectOne(`${apiUrl}/create`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(request);
      req.flush(mockResponse);
    });
  });
});
