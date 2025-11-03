import { Routes } from '@angular/router';
import { LaboratoryResultsComponent } from './laboratory-results.component';
import { LaboratoryResultsMainComponent } from './main/main.component';

export default [
    {
        path     : '',
        component: LaboratoryResultsComponent,
        children : [
            {
                path     : '',
                component: LaboratoryResultsMainComponent,
            },
        ],
    },
] as Routes;

