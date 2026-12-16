import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { catchError, of } from 'rxjs';
import { ProductService } from '../../../core/services/product.service';
import { StoreService } from '../../../core/services/store.service';
import { StoreReviewService } from '../../../core/services/store-review.service';
import { ToastService } from '../../../core/services/toast.service';
import { CartService } from '../../../core/services/cart.service';
import { extractErrorMessage } from '../../../core/utils/error.util';
import { Product } from '../../../shared/models/product';
import { Store } from '../../../shared/models/store';
import { DtoStoreReview, DtoStoreReviewRequest, DtoStoreScore } from '../../../shared/models/store-review';
import { AuthService } from '../../../core/services/auth.service';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../shared/components/breadcrumb/breadcrumb.component';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-ind-store-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, BreadcrumbComponent, TranslateModule, FormsModule],
  templateUrl: './ind-store-detail.component.html',
  styleUrl: './ind-store-detail.component.css'
})
export class IndStoreDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private location = inject(Location);
  private productService = inject(ProductService);
  private storeService = inject(StoreService);
  private storeReviewService = inject(StoreReviewService);
  private toastService = inject(ToastService);
  private cartService = inject(CartService);
  private authService = inject(AuthService);
  private translate = inject(TranslateService);

  storeId: number | null = null;
  store: Store | null = null;
  products: Product[] = [];
  userRole: string | null = null;
  breadcrumbs: BreadcrumbItem[] = [];

  isLoading = true;
  errorMessage = '';

  // Pagination
  pageNumber = 0;
  pageSize = 12;
  totalPages = 0;

  // Store score
  storeScore: DtoStoreScore | null = null;

  // Reviews
  reviews: DtoStoreReview[] = [];
  reviewsLoading = false;
  reviewPageNumber = 0;
  reviewPageSize = 5;
  reviewTotalPages = 0;

  // Review form
  showReviewForm = false;
  reviewSubmitting = false;
  reviewRequest: DtoStoreReviewRequest = {
    storeId: 0,
    deliveryRating: 5,
    communicationRating: 5,
    packagingRating: 5,
    commentText: ''
  };

  ngOnInit(): void {
    this.userRole = this.authService.getRole();
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.storeId = Number(idParam);
      this.reviewRequest.storeId = this.storeId;
      this.fetchStoreData();
    } else {
      this.errorMessage = 'STORE_DETAIL.invalidId';
      this.isLoading = false;
    }
  }

  fetchStoreData(): void {
    if (!this.storeId) return;

    this.isLoading = true;

    this.storeService.getStoreById(this.storeId).subscribe({
      next: (storeData) => {
        this.store = storeData;
        this.breadcrumbs = [
          { label: this.translate.instant('IND.nav.browseStores'), route: ['/individual/stores'] },
          { label: storeData.name }
        ];
        this.fetchProducts();
        this.fetchStoreScore();
        this.fetchReviews();
      },
      error: (err) => {
        console.error('Error fetching store', err);
        this.errorMessage = 'STORE_DETAIL.loadError';
        this.isLoading = false;
      }
    });
  }

  fetchProducts(): void {
    if (!this.storeId) return;

    this.productService.getProductsByStoreId(this.storeId, { pageNumber: this.pageNumber, pageSize: this.pageSize }).subscribe({
        next: (data) => {
            this.products = data?.content || [];
            this.totalPages = Math.ceil((data?.totalElement || 0) / this.pageSize);
            this.isLoading = false;
        },
        error: (err) => {
            console.error('Error fetching store products', err);
            this.errorMessage = 'STORE_DETAIL.productsError';
            this.isLoading = false;
        }
    });
  }

  fetchStoreScore(): void {
    if (!this.storeId) return;
    this.storeReviewService.getStoreScore(this.storeId)
      .pipe(catchError(() => of(null)))
      .subscribe(score => { this.storeScore = score; });
  }

  fetchReviews(): void {
    if (!this.storeId) return;
    this.reviewsLoading = true;
    this.storeReviewService.getByStoreId(this.storeId, { pageNumber: this.reviewPageNumber, pageSize: this.reviewPageSize })
      .pipe(catchError(() => of(null)))
      .subscribe(data => {
        this.reviews = data?.content || [];
        this.reviewTotalPages = data ? Math.ceil(data.totalElement / this.reviewPageSize) : 0;
        this.reviewsLoading = false;
      });
  }

  submitReview(): void {
    this.reviewSubmitting = true;
    this.storeReviewService.create(this.reviewRequest).subscribe({
      next: () => {
        this.toastService.showSuccess(this.translate.instant('STORE_REVIEWS.submitSuccess'));
        this.showReviewForm = false;
        this.resetReviewForm();
        this.fetchStoreScore();
        this.reviewPageNumber = 0;
        this.fetchReviews();
        this.reviewSubmitting = false;
      },
      error: (err) => {
        const msg = err?.error?.errorMessage || this.translate.instant('STORE_REVIEWS.submitError');
        this.toastService.showError(msg);
        this.reviewSubmitting = false;
      }
    });
  }

  resetReviewForm(): void {
    this.reviewRequest = {
      storeId: this.storeId ?? 0,
      deliveryRating: 5,
      communicationRating: 5,
      packagingRating: 5,
      commentText: ''
    };
  }

  prevReviewPage(): void {
    if (this.reviewPageNumber > 0) {
      this.reviewPageNumber--;
      this.fetchReviews();
    }
  }

  nextReviewPage(): void {
    if (this.reviewPageNumber < this.reviewTotalPages - 1) {
      this.reviewPageNumber++;
      this.fetchReviews();
    }
  }

  prevPage(): void {
    if (this.pageNumber > 0) {
      this.pageNumber--;
      this.fetchProducts();
    }
  }

  nextPage(): void {
    if (this.pageNumber < this.totalPages - 1) {
      this.pageNumber++;
      this.fetchProducts();
    }
  }

  addToCart(product: Product): void {
    if (!product.id) return;
    this.cartService.addItemToCart({ productId: product.id, quantity: 1 }).subscribe({
      next: () => this.toastService.showSuccess('PRODUCTS.added', { name: product.name }),
      error: (err) => this.toastService.showError(extractErrorMessage(err, 'PRODUCTS.addError'))
    });
  }

  getImageUrl(product: Product): string {
    return this.productService.getPrimaryImageUrl(product);
  }

  goBack(): void {
    this.location.back();
  }

  goToPage(pageStr: string): void {
    const page = parseInt(pageStr, 10);
    if (!isNaN(page) && page > 0 && page <= this.totalPages) {
      this.pageNumber = page - 1;
      this.fetchProducts();
    }
  }

  starArray(n: number): number[] {
    return Array.from({ length: 5 }, (_, i) => i + 1);
  }

  ratingLabel(val: number): string {
    const labels: Record<number, string> = { 1: '★', 2: '★★', 3: '★★★', 4: '★★★★', 5: '★★★★★' };
    return labels[val] ?? '★★★★★';
  }
}
