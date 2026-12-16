import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { CorpProductsComponent } from './corp-products.component';
import { ProductService } from '../../../core/services/product.service';
import { StoreService } from '../../../core/services/store.service';
import { CategoryService } from '../../../core/services/category.service';
import { Product } from '../../../shared/models/product';

describe('CorpProductsComponent stock handling', () => {
  let component: CorpProductsComponent;
  let productService: jasmine.SpyObj<ProductService>;

  const makeProduct = (id: number, name: string, stock: number): Product => ({
    id,
    name,
    description: 'desc',
    images: [],
    sku: `SKU-${id}`,
    unitPrice: 10,
    stockQuantity: stock,
    storeId: 1,
    categoryName: 'Cat'
  });

  const productA = makeProduct(1, 'Product A', 5);
  const productB = makeProduct(2, 'Product B', 9);

  beforeEach(() => {
    productService = jasmine.createSpyObj<ProductService>('ProductService', [
      'updateProduct', 'createProduct', 'getProductsByStoreId'
    ]);
    productService.updateProduct.and.callFake((id: number) => of(makeProduct(id, 'x', 0)));
    productService.createProduct.and.returnValue(of(makeProduct(3, 'New', 1)));

    const storeService = jasmine.createSpyObj<StoreService>('StoreService', ['getMyStores']);
    storeService.getMyStores.and.returnValue(of({ content: [], totalElement: 0 } as any));
    const categoryService = jasmine.createSpyObj<CategoryService>('CategoryService', ['getAllCategories']);
    categoryService.getAllCategories.and.returnValue(of({ content: [{ id: 7, name: 'Cat' }], totalElement: 1 } as any));

    TestBed.configureTestingModule({
      imports: [CorpProductsComponent, TranslateModule.forRoot()],
      providers: [
        { provide: ProductService, useValue: productService },
        { provide: StoreService, useValue: storeService },
        { provide: CategoryService, useValue: categoryService },
        { provide: ActivatedRoute, useValue: {} }
      ]
    });
    const fixture = TestBed.createComponent(CorpProductsComponent);
    component = fixture.componentInstance;
    component.selectedStoreId = 1;
    component.products = [{ ...productA }, { ...productB }];
    component.categories = [{ id: 7, name: 'Cat' } as any];
  });

  const lastUpdateRequest = () => productService.updateProduct.calls.mostRecent().args[1];

  it('edit: changing only the name omits stockQuantity from the request', () => {
    component.openProductModal(productA);
    component.productForm.patchValue({ name: 'Renamed' });
    component.saveProduct();

    expect(lastUpdateRequest().name).toBe('Renamed');
    expect('stockQuantity' in lastUpdateRequest()).toBeFalse();
  });

  it('edit: changing stock sends the new value', () => {
    component.openProductModal(productA);
    component.productForm.patchValue({ stockQuantity: 12 });
    component.saveProduct();

    expect(lastUpdateRequest().stockQuantity).toBe(12);
  });

  it('edit: changing stock to 0 sends 0', () => {
    component.openProductModal(productA);
    component.productForm.patchValue({ stockQuantity: 0 });
    component.saveProduct();

    expect(lastUpdateRequest().stockQuantity).toBe(0);
  });

  it('create: always sends stockQuantity', () => {
    component.openProductModal();
    component.productForm.patchValue({
      name: 'New', description: 'd', sku: 'S', unitPrice: 5, stockQuantity: 4, categoryId: 7
    });
    component.saveProduct();

    expect(productService.createProduct.calls.mostRecent().args[0].stockQuantity).toBe(4);
  });

  it('create: sends stockQuantity even when left at the default 0', () => {
    component.openProductModal();
    component.productForm.patchValue({
      name: 'New', description: 'd', sku: 'S', unitPrice: 5, categoryId: 7
    });
    component.saveProduct();

    expect(productService.createProduct.calls.mostRecent().args[0].stockQuantity).toBe(0);
  });

  it('edit B after changing stock of A and closing: stockQuantity is omitted', () => {
    component.openProductModal(productA);
    component.productForm.patchValue({ stockQuantity: 50 });
    component.closeProductModal();

    component.openProductModal(productB);
    component.productForm.patchValue({ name: 'B renamed' });
    component.saveProduct();

    expect(productService.updateProduct.calls.mostRecent().args[0]).toBe(2);
    expect('stockQuantity' in lastUpdateRequest()).toBeFalse();
  });
});
