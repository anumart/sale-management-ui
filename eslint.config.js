import tseslint from 'typescript-eslint'

const NO_AXIOS_PATH = {
  name: 'axios',
  message: 'R1 (docs/api-integration-rules.md): ห้าม import axios นอก src/lib/http.ts — ใช้ http จาก @/lib/http แทน',
}

const NO_MOCKS_PATTERN = {
  group: ['@/mocks/*', '@/mocks', '../mocks/*', '../../mocks/*', './mocks/*'],
  message: 'R1 (docs/api-integration-rules.md): ห้าม import @/mocks/* นอก src/lib/http.ts, src/main.tsx และ src/mocks/',
}

// R4, R5 (ใบงาน C1 ข้อ 3): catalog pages read master data through React Query only. store.ts / mockData.ts stay as the
// mock database (src/mocks/handlers.ts) and for pages outside catalog until the master-data cutover (D-01).
const NO_CATALOG_STORE_PATTERN = {
  group: [
    './store',
    './mockData',
    '@/features/catalog/store',
    '@/features/catalog/mockData',
    '@/features/*/store',
    '@/features/*/mockData',
    '../*/store',
    '../*/mockData',
  ],
  message: 'R4, R5 (docs/api-integration-rules.md, ใบงาน C1): features/catalog ห้าม import store/mockData — ใช้ hooks ใน ./api (React Query)',
}

// R4, R5 (ใบงาน C2): the supplier pages read suppliers / pickup points / offers through React Query only. procurement's
// store.ts / mockData.ts stay (mock database + plans/POs/logistics not migrated yet), so the rule covers the supplier
// files only, not the whole folder.
const NO_SUPPLIER_STORE_PATTERN = {
  group: [
    './store',
    './mockData',
    '@/features/procurement/store',
    '@/features/procurement/mockData',
    '@/features/*/store',
    '@/features/*/mockData',
    '../*/store',
    '../*/mockData',
  ],
  message: 'R4, R5 (docs/api-integration-rules.md, ใบงาน C2): หน้า supplier ห้าม import store/mockData — ใช้ hooks ใน ./api (React Query)',
}

// R4, R5 (ใบงาน C3): customers / sku-maps / consignment routes are read through React Query only. sales' store.ts,
// consignmentStore.ts, mockData.ts and consignmentMock.ts stay (mock database + orders/estimates/visits/logistics not
// migrated yet), so the full ban covers the migrated files only.
const NO_SALES_STORE_PATTERN = {
  group: [
    './store',
    './mockData',
    './consignmentStore',
    './consignmentMock',
    '@/features/sales/store',
    '@/features/sales/mockData',
    '@/features/sales/consignmentStore',
    '@/features/sales/consignmentMock',
    '@/features/*/store',
    '@/features/*/mockData',
    '../*/store',
    '../*/mockData',
  ],
  message: 'R4, R5 (docs/api-integration-rules.md, ใบงาน C3): ไฟล์ลูกค้า/สายฝากขายที่ย้ายแล้วห้าม import store/mockData — ใช้ hooks ใน ./api (React Query)',
}

// ใบงาน C3 Q3: the customer list / detail pages still read orders, shop stock, visits and invoices (not migrated) from
// the sales store, so only the seed data is banned there and customers may not be read from the store.
const NO_SALES_SEED_PATTERN = {
  group: ['./mockData', './consignmentMock', '@/features/sales/mockData', '@/features/sales/consignmentMock'],
  message: 'R5 (docs/api-integration-rules.md, ใบงาน C3): หน้าลูกค้าห้าม import mockData ของ sales — ใช้ hooks ใน ./api (React Query)',
}

const NO_SALES_STORE_CUSTOMER_PATHS = [
  {
    name: './store',
    importNames: ['customerById', 'useCustomer'],
    message: 'R4 (docs/api-integration-rules.md, ใบงาน C3): ข้อมูลลูกค้ามาจาก useCustomerList / useCustomerDetail ใน ./api เท่านั้น',
  },
]

const NO_SALES_STORE_CUSTOMERS_SYNTAX = [
  {
    selector: 'MemberExpression[property.name="customers"]',
    message: 'R4 (docs/api-integration-rules.md, ใบงาน C3): ห้ามอ่าน customers จาก store — ใช้ useCustomerList / useCustomerDetail ใน ./api',
  },
]

// R4, R5 (ใบงาน C5): the vehicle and vehicle-route pages read vehicles / routes / stops through React Query only.
// logistics' store.ts / mockData.ts stay (mock database + run sheets / delivery sheets / day load not migrated yet),
// so the rule covers the migrated files only, not the whole folder.
const NO_LOGISTICS_STORE_PATTERN = {
  group: [
    './store',
    './mockData',
    './deliveryStore',
    '@/features/logistics/store',
    '@/features/logistics/mockData',
    '@/features/logistics/deliveryStore',
    '@/features/*/store',
    '@/features/*/mockData',
    '../*/store',
    '../*/mockData',
  ],
  message: 'R4, R5 (docs/api-integration-rules.md, ใบงาน C5): ไฟล์รถ/เส้นทางรถที่ย้ายแล้วห้าม import store/mockData — ใช้ hooks ใน ./api (React Query)',
}

// R4, R5 (ใบงาน C6): the production-line page and form read lines and product names through React Query only.
// production's store.ts / mockData.ts stay (mock database + production orders / planning / dashboard / sales actions
// not migrated yet), so the rule covers the migrated files only, not the whole folder.
const NO_PRODUCTION_STORE_PATTERN = {
  group: [
    './store',
    './mockData',
    './planStore',
    '@/features/production/store',
    '@/features/production/mockData',
    '@/features/production/planStore',
    '@/features/*/store',
    '@/features/*/mockData',
    '../*/store',
    '../*/mockData',
  ],
  message: 'R4, R5 (docs/api-integration-rules.md, ใบงาน C6): ไฟล์ไลน์ผลิตที่ย้ายแล้วห้าม import store/mockData — ใช้ hooks ใน ./api (React Query)',
}

const NO_FETCH_AND_XHR_SYNTAX = [
  {
    selector: 'CallExpression[callee.name="fetch"]',
    message: 'R1 (docs/api-integration-rules.md): ห้ามเรียก fetch() โดยตรง — ใช้ http จาก @/lib/http แทน',
  },
  {
    selector: 'CallExpression[callee.property.name="fetch"][callee.object.name=/^(window|globalThis|self)$/]',
    message: 'R1 (docs/api-integration-rules.md): ห้ามเรียก fetch() โดยตรง — ใช้ http จาก @/lib/http แทน',
  },
  {
    selector: 'Identifier[name="XMLHttpRequest"]',
    message: 'R1 (docs/api-integration-rules.md): ห้ามใช้ XMLHttpRequest — ใช้ http จาก @/lib/http แทน',
  },
]

const NO_DANGEROUS_SYNTAX = [
  {
    selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
    message: 'R19 (docs/api-integration-rules.md): ห้ามใช้ dangerouslySetInnerHTML กับข้อมูลจาก API',
  },
  {
    selector: 'Property[key.name="dangerouslySetInnerHTML"]',
    message: 'R19 (docs/api-integration-rules.md): ห้ามใช้ dangerouslySetInnerHTML กับข้อมูลจาก API',
  },
  {
    selector: 'CallExpression[callee.name="eval"]',
    message: 'R19 (docs/api-integration-rules.md): ห้ามใช้ eval()',
  },
]

const NO_STORAGE_SYNTAX = [
  {
    selector: 'MemberExpression[object.name=/^(window|globalThis|self)$/][property.name="localStorage"]',
    message: 'R4, R18 (docs/api-integration-rules.md): ห้ามใช้ localStorage นอก src/lib/',
  },
  {
    selector: 'MemberExpression[object.name=/^(window|globalThis|self)$/][property.name="sessionStorage"]',
    message: 'R4, R18 (docs/api-integration-rules.md): ห้ามใช้ sessionStorage นอก src/lib/',
  },
]

const NO_STORAGE_GLOBALS = [
  {
    name: 'localStorage',
    message: 'R4, R18 (docs/api-integration-rules.md): ห้ามใช้ localStorage นอก src/lib/',
  },
  {
    name: 'sessionStorage',
    message: 'R4, R18 (docs/api-integration-rules.md): ห้ามใช้ sessionStorage นอก src/lib/',
  },
]

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'src/routeTree.gen.ts', 'src/api/schema.d.ts', 'scripts/**'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
    },
    linterOptions: {
      // R26 (docs/api-integration-rules.md): forbid unused eslint-disable directives
      reportUnusedDisableDirectives: 'error',
    },
    rules: {
      // R1: forbid direct axios and @/mocks/* imports
      'no-restricted-imports': [
        'error',
        {
          paths: [NO_AXIOS_PATH],
          patterns: [NO_MOCKS_PATTERN],
        },
      ],
      // R4, R18: forbid localStorage/sessionStorage outside src/lib/
      'no-restricted-globals': ['error', ...NO_STORAGE_GLOBALS],
      // R1, R4, R18, R19: forbid fetch, XMLHttpRequest, window.*Storage, dangerouslySetInnerHTML, eval
      'no-restricted-syntax': [
        'error',
        ...NO_FETCH_AND_XHR_SYNTAX,
        ...NO_STORAGE_SYNTAX,
        ...NO_DANGEROUS_SYNTAX,
      ],
      // R19: forbid indirect/direct eval
      'no-eval': 'error',
      // R26: forbid @ts-ignore / @ts-nocheck
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-expect-error': 'allow-with-description',
        },
      ],
    },
  },
  // Allowed: src/lib/** may access localStorage/sessionStorage (R4, R18)
  {
    files: ['src/lib/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-syntax': ['error', ...NO_FETCH_AND_XHR_SYNTAX, ...NO_DANGEROUS_SYNTAX],
    },
  },
  // Allowed: src/lib/http.ts (and its unit test) may import axios and @/mocks/* (R1)
  {
    files: ['src/lib/http.ts', 'src/lib/http.test.ts'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  // Allowed: src/main.tsx and src/mocks/** may import @/mocks/*, but still cannot import axios (R1)
  {
    files: ['src/main.tsx', 'src/mocks/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { paths: [NO_AXIOS_PATH] }],
    },
  },
  // Migrated feature (ใบงาน C1): catalog pages must not read the mock store/mockData (its own store.ts/mockData.ts are the mock database)
  {
    files: ['src/features/catalog/**/*.{ts,tsx}'],
    ignores: ['src/features/catalog/store.ts', 'src/features/catalog/mockData.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [NO_AXIOS_PATH],
          patterns: [NO_MOCKS_PATTERN, NO_CATALOG_STORE_PATTERN],
        },
      ],
    },
  },
  // Migrated part (ใบงาน C2): supplier / pickup point / offer files must not read the mock store/mockData
  {
    files: [
      'src/features/procurement/api.ts',
      'src/features/procurement/mappers.ts',
      'src/features/procurement/mappers.test.ts',
      'src/features/procurement/suppliers.test.tsx',
      'src/features/procurement/SuppliersListPage.tsx',
      'src/features/procurement/SuppliersTable.tsx',
      'src/features/procurement/SupplierDetailPage.tsx',
      'src/features/procurement/SupplierMaterials.tsx',
      'src/features/procurement/AddSupplierModal.tsx',
      'src/features/procurement/AddSupplierRouteModal.tsx',
      'src/features/procurement/SupplierMaterialModal.tsx',
      'src/features/procurement/PickupPointCard.tsx',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [NO_AXIOS_PATH],
          patterns: [NO_MOCKS_PATTERN, NO_SUPPLIER_STORE_PATTERN],
        },
      ],
    },
  },
  // Migrated part (ใบงาน C3): customer / sku-map / consignment route files must not read the mock store/mockData
  {
    files: [
      'src/features/sales/api.ts',
      'src/features/sales/mappers.ts',
      'src/features/sales/mappers.test.ts',
      'src/features/sales/customers.test.tsx',
      'src/features/sales/CustomerFormModal.tsx',
      'src/features/sales/customerActions.ts',
      'src/features/sales/ConsignmentRoutesPage.tsx',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [NO_AXIOS_PATH],
          patterns: [NO_MOCKS_PATTERN, NO_SALES_STORE_PATTERN],
        },
      ],
    },
  },
  // Migrated part (ใบงาน C5): vehicle / vehicle route / stop files must not read the mock store/mockData
  {
    files: [
      'src/features/logistics/api.ts',
      'src/features/logistics/mappers.ts',
      'src/features/logistics/mappers.test.ts',
      'src/features/logistics/vehicles.test.tsx',
      'src/features/logistics/VehiclesListPage.tsx',
      'src/features/logistics/AddVehicleModal.tsx',
      'src/features/logistics/VehicleRoutesPage.tsx',
      'src/features/logistics/AddRouteModal.tsx',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [NO_AXIOS_PATH],
          patterns: [NO_MOCKS_PATTERN, NO_LOGISTICS_STORE_PATTERN],
        },
      ],
    },
  },
  // Migrated part (ใบงาน C6): production-line files must not read the mock store/mockData
  {
    files: [
      'src/features/production/api.ts',
      'src/features/production/mappers.ts',
      'src/features/production/mappers.test.ts',
      'src/features/production/lines.test.tsx',
      'src/features/production/LinesPage.tsx',
      'src/features/production/LineFormModal.tsx',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [NO_AXIOS_PATH],
          patterns: [NO_MOCKS_PATTERN, NO_PRODUCTION_STORE_PATTERN],
        },
      ],
    },
  },
  // Partly migrated pages (ใบงาน C3 Q3): customer data through React Query; orders / stock / visits / invoices still from the store
  {
    files: ['src/features/sales/CustomersPage.tsx', 'src/features/sales/CustomerDetailPage.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [NO_AXIOS_PATH, ...NO_SALES_STORE_CUSTOMER_PATHS],
          patterns: [NO_MOCKS_PATTERN, NO_SALES_SEED_PATTERN],
        },
      ],
      'no-restricted-syntax': [
        'error',
        ...NO_FETCH_AND_XHR_SYNTAX,
        ...NO_STORAGE_SYNTAX,
        ...NO_DANGEROUS_SYNTAX,
        ...NO_SALES_STORE_CUSTOMERS_SYNTAX,
      ],
    },
  },
  // legacy: ย้ายแล้วลบรายการนี้ — mock Axios adapter infrastructure imports AxiosError/types from axios
  {
    files: ['src/mocks/adapter.ts'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  // legacy: ย้ายแล้วลบรายการนี้ — settings store still persists to localStorage until migrated to API
  {
    files: ['src/features/settings/store.ts'],
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-syntax': ['error', ...NO_FETCH_AND_XHR_SYNTAX, ...NO_DANGEROUS_SYNTAX],
    },
  },
  // legacy: ย้ายแล้วลบรายการนี้ — pre-existing eslint-disable-next-line react-hooks/exhaustive-deps comments
  {
    files: [
      'src/components/ui/Select.tsx',
      'src/features/procurement/PlanSourcePickers.tsx',
      'src/features/production/CapacityPage.tsx',
    ],
    linterOptions: {
      reportUnusedDisableDirectives: 'off',
    },
    plugins: {
      'react-hooks': {
        rules: {
          'exhaustive-deps': { create: () => ({}) },
        },
      },
    },
  },
)
