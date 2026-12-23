import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CodConfigComponent } from './cod-config.component';

describe('CodConfigComponent', () => {
  let component: CodConfigComponent;
  let fixture: ComponentFixture<CodConfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [CodConfigComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CodConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
