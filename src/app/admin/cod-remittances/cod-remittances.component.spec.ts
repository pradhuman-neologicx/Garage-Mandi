import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CodRemittancesComponent } from './cod-remittances.component';

describe('CodRemittancesComponent', () => {
  let component: CodRemittancesComponent;
  let fixture: ComponentFixture<CodRemittancesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [CodRemittancesComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CodRemittancesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
