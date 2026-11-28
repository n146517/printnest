import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastHostComponent } from './shared/toast-host.component';
import { LoginModalComponent } from './shared/login-modal.component';
import { TopProgressComponent } from './shared/top-progress.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastHostComponent, LoginModalComponent, TopProgressComponent],
  template: '<app-top-progress /><router-outlet /><app-toast-host /><app-login-modal />'
})
export class App {}
