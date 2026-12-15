import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { StoreService } from '../../../core/services/store.service';
import { Store } from '../../../shared/models/store';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-admin-stores',
  standalone: true,
  imports: [TranslateModule, CommonModule, RouterModule],
  templateUrl: './admin-stores.component.html',
  styleUrl: './admin-stores.component.css'
})
export class AdminStoresComponent implements OnInit {
  private translate = inject(TranslateService);

  stores: Store[] = [];
  isLoading = true;
  errorMessage = '';

  // Pagination
  pageNumber = 0;
  pageSize = 20;
  totalPages = 0;

  constructor(private storeService: StoreService) {}

  ngOnInit(): void {
    this.loadStores();
  }

  loadStores(): void {
    this.isLoading = true;
    this.storeService.getAllStores({ pageNumber: this.pageNumber, pageSize: this.pageSize }).subscribe({
      next: (res) => {
        this.stores = res?.content || [];
        this.totalPages = Math.ceil((res?.totalElement || 0) / this.pageSize);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading stores', err);
        this.errorMessage = 'ADMIN_STORES.loadError';
        this.isLoading = false;
      }
    });
  }

  prevPage(): void { if (this.pageNumber > 0) { this.pageNumber--; this.loadStores(); } }
  nextPage(): void { if (this.pageNumber < this.totalPages - 1) { this.pageNumber++; this.loadStores(); } }

  deleteStore(id: number): void {
    if (confirm(this.translate.instant('ADMIN_STORES.deleteConfirm'))) {
      this.storeService.deleteStore(id).subscribe({
        next: () => {
          this.stores = this.stores.filter(s => s.id !== id);
        },
        error: (err) => {
          console.error('Error deleting store', err);
          alert(this.translate.instant('ADMIN_STORES.deleteError'));
        }
      });
    }
  }

  goToPage(pageStr: string): void {
    const page = parseInt(pageStr, 10);
    if (!isNaN(page) && page > 0 && page <= this.totalPages) {
      this.pageNumber = page - 1;
      this.loadStores();
    }
  }
}
