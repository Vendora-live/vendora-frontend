import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { catchError, of } from 'rxjs';
import { StoreService } from '../../../core/services/store.service';
import { StoreReviewService } from '../../../core/services/store-review.service';
import { Store, StoreRequest } from '../../../shared/models/store';
import { DtoStoreScore } from '../../../shared/models/store-review';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-corp-dashboard',
  imports: [TranslateModule, CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './corp-dashboard.component.html',
  styleUrl: './corp-dashboard.component.css'
})
export class CorpDashboardComponent implements OnInit {
  private translate = inject(TranslateService);

  store: Store | null = null;
  isLoading = false;
  storeScore: DtoStoreScore | null = null;

  // Edit mode
  showEditModal = false;
  editForm: FormGroup;

  constructor(
    private storeService: StoreService,
    private storeReviewService: StoreReviewService,
    private fb: FormBuilder
  ) {
    this.editForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(3)]]
    });
  }

  ngOnInit(): void {
    this.loadStore();
  }

  loadStore(): void {
    this.isLoading = true;
    this.storeService.getMyStores({ pageNumber: 0, pageSize: 10 }).subscribe({
      next: (res) => {
        const stores = res?.content || [];
        this.store = stores.length > 0 ? stores[0] : null;
        this.isLoading = false;
        if (this.store?.id) {
          this.loadStoreScore(this.store.id);
        }
      },
      error: (err) => {
        console.error('Error fetching store', err);
        this.isLoading = false;
      }
    });
  }

  loadStoreScore(storeId: number): void {
    this.storeReviewService.getStoreScore(storeId)
      .pipe(catchError(() => of(null)))
      .subscribe(score => { this.storeScore = score; });
  }

  openEditModal(): void {
    if (!this.store) return;
    this.editForm.patchValue({ name: this.store.name });
    this.showEditModal = true;
  }

  closeEditModal(): void {
    this.showEditModal = false;
  }

  saveStore(): void {
    if (this.editForm.invalid || !this.store?.id) return;

    const request: StoreRequest = { name: this.editForm.value.name };
    this.storeService.updateStore(this.store.id, request).subscribe({
      next: (updated) => {
        this.store = updated;
        this.closeEditModal();
      },
      error: (err) => {
        console.error('Error updating store', err);
        alert(this.translate.instant('CORP_DASH.updateError'));
      }
    });
  }

  scoreWidth(val: number): number {
    return (val / 5) * 100;
  }
}
