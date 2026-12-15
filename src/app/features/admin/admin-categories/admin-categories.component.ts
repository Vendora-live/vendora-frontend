import { Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CategoryService } from '../../../core/services/category.service';
import { Category, CategoryRequest } from '../../../shared/models/category';
import { extractErrorMessage } from '../../../core/utils/error.util';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [TranslateModule, CommonModule, FormsModule],
  templateUrl: './admin-categories.component.html',
  styleUrl: './admin-categories.component.css',
  encapsulation: ViewEncapsulation.None
})
export class AdminCategoriesComponent implements OnInit {
  private translate = inject(TranslateService);

  categories: Category[] = [];
  isLoading = true;
  errorMessage = '';
  successMessage = '';

  // Modal state
  showModal = false;
  isSaving = false;
  modalError = '';
  editingCategoryId: number | null = null;

  // Form fields (plain ngModel, no ReactiveFormsModule needed)
  formName = '';
  formParentId: number | null = null;

  constructor(private categoryService: CategoryService) {}

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.categoryService.getAllCategories({ pageNumber: 0, pageSize: 100 }).subscribe({
      next: (res) => {
        this.categories = res?.content || [];
        this.isLoading = false;
      },
      error: (err) => {
        this.errorMessage = extractErrorMessage(err, 'ADMIN_CATEGORIES.loadError');
        this.isLoading = false;
      }
    });
  }

  openCreateModal(): void {
    this.editingCategoryId = null;
    this.formName = '';
    this.formParentId = null;
    this.modalError = '';
    this.showModal = true;
  }

  openEditModal(category: Category): void {
    this.editingCategoryId = category.id;
    this.formName = category.name;
    this.formParentId = category.parentId;
    this.modalError = '';
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
    this.modalError = '';
  }

  saveCategory(): void {
    if (!this.formName.trim()) {
      this.modalError = 'ADMIN_CATEGORIES.nameRequired';
      return;
    }

    this.isSaving = true;
    this.modalError = '';

    const request: CategoryRequest = {
      name: this.formName.trim(),
      parentId: this.formParentId ? Number(this.formParentId) : null
    };

    if (this.editingCategoryId !== null) {
      this.categoryService.updateCategoryById(this.editingCategoryId, request).subscribe({
        next: (updated) => {
          const idx = this.categories.findIndex(c => c.id === updated.id);
          if (idx !== -1) this.categories[idx] = updated;
          this.isSaving = false;
          this.closeModal();
          this.showSuccess('ADMIN_CATEGORIES.updated');
        },
        error: (err) => {
          this.modalError = extractErrorMessage(err, 'ADMIN_CATEGORIES.updateError');
          this.isSaving = false;
        }
      });
    } else {
      this.categoryService.createCategory(request).subscribe({
        next: (created) => {
          this.categories.push(created);
          this.isSaving = false;
          this.closeModal();
          this.showSuccess('ADMIN_CATEGORIES.createdOk');
        },
        error: (err) => {
          this.modalError = extractErrorMessage(err, 'ADMIN_CATEGORIES.createError');
          this.isSaving = false;
        }
      });
    }
  }

  deleteCategory(id: number): void {
    if (!confirm(this.translate.instant('ADMIN_CATEGORIES.deleteConfirm'))) return;
    this.categoryService.deleteCategoryById(id).subscribe({
      next: () => {
        this.categories = this.categories.filter(c => c.id !== id);
        this.showSuccess('ADMIN_CATEGORIES.deleted');
      },
      error: (err) => {
        this.errorMessage = extractErrorMessage(err, 'ADMIN_CATEGORIES.deleteError');
      }
    });
  }

  private showSuccess(msg: string): void {
    this.successMessage = msg;
    setTimeout(() => this.successMessage = '', 3500);
  }
}
