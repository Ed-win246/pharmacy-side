<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { useRouter,useRoute } from 'vue-router';
import api from '@/lib/api';
import { Banknote, Calendar, CircleAlert, Funnel, ScanBarcodeIcon, Tag } from 'lucide-vue-next';
import toast from '@tsirosgeorge/toastnotification';
import { Chart,LineController,LineElement,PointElement,CategoryScale,LinearScale,Tooltip,Legend } from 'chart.js';
 Chart.register(LineController,LineElement,PointElement,CategoryScale,LinearScale,Tooltip,Legend);

const router = useRouter();
const route = useRoute();
const user = ref(null);
const loading = ref(true);
const stockLevels = ref([]);
const ExpiredBatches = ref(false);
const currentDate = new Intl.DateTimeFormat('en-UG', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
}).format(new Date());
const today = (() => {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
})();



onMounted(async () => {
  try {
    const { data } = await api.get('/user');
    user.value = data;
  } catch (e) {
    // token invalid/expired — send back to login
    router.push('/login');
  } finally {
    loading.value = false;
  }
      await fetchStockLevels();
      await fetchDashboardTransaction();
      await fetchTopProducts();
});
//route to path 
const goTo = (path)=> router.push(path);


//fetching expired batches
const expiredBatchesCount = computed(()=>
   stockLevels.value.filter((batch)=>{
    const expiryDate = String(batch.expiryDate ?? batch.expiry_date ?? '').slice(0,10);
    return expiryDate && expiryDate < today && Number(batch.quantity) > 0;
   }).length
  );

async function fetchStockLevels(){
  ExpiredBatches.value = true;

  try{
    const {data} = await api.get('stock-levels');
    stockLevels.value = data;
    
  }catch(error){
    console.error('Failed to fetch Expired Batches',error);
    toast.error('failed to fetch expired batches');
  }finally{
    ExpiredBatches.value = false;
  }
}
//within a specific number of days
function daysUntilExpiry(expiryDate) {
  const date = String(expiryDate ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  // Compare dates as UTC calendar days to avoid timezone shifts.
  const [year, month, day] = date.split('-').map(Number);
  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);
  const expiry = Date.UTC(year, month - 1, day);
  const current = Date.UTC(todayYear, todayMonth - 1, todayDay);

  return Math.floor((expiry - current) / 86_400_000);
}

const batchesWithStock = computed(() =>
  stockLevels.value.filter(batch => Number(batch.quantity) > 0)
);

const expiringWithin14Days = computed(() =>
  batchesWithStock.value.filter(batch => {
    const days = daysUntilExpiry(batch.expiry_date);
    return days !== null && days >= 0 && days <= 14;
  }).length
);

const expiringWithin30Days = computed(() =>
  batchesWithStock.value.filter(batch => {
    const days = daysUntilExpiry(batch.expiry_date);
    return days !== null && days >= 0 && days <= 30;
  }).length
);
const range = Number(route.query.range);
//from and to date filter 
const fromDate = ref(today)
const toDate =ref(today)
//these remember the dates last applied by the filter button
const appliedFrom = ref(today)
const appliedTo = ref(today)

const salesRows = ref([])
const purchaseRows =ref([])
const expenseRows = ref([])

function listFromResponse(data){
  if(Array.isArray(data)) return data;
  if(Array.isArray(data?.data)) return data.data;
  return [];
}

//fecth teh sales and the purchases and the newly added expenses
async function fetchDashboardTransaction(){
  try{
    const [salesResponse, purchaseResponse,expenseResponse] = await Promise.all([
      api.get('/sales'),
      api.get('/purchases'),
      api.get('/expenses')
    ]);
    salesRows.value = listFromResponse(salesResponse.data);
    purchaseRows.value = listFromResponse(purchaseResponse.data);
    expenseRows.value = listFromResponse(expenseResponse.data);
  }catch(error){
    console.error('Failed to fetch dashboard transactions',error);
    toast.error('Failed to fetch dashboard transactions');
  }
}
//date filter and total calculations
function isInAppliedRange(value){
  const date = String(value ?? '').slice(0,10);

  return Boolean(
    date && 
    date >= appliedFrom.value &&
    date <= appliedTo.value
  );
}
const salesTotal = computed(()=> 
  salesRows.value 
    .filter((sale)=> isInAppliedRange(sale.dateAdded ?? sale.pay_date ?? sale.created_at))
    .reduce(
      (sum,sale)=>sum + Number(sale.total_cost ?? sale.cartTotal ?? 0),0
));
const expenseTotal = computed(()=>
  expenseRows.value
  .filter((expense)=>isInAppliedRange(expense.dateAdded ?? expense.pay_date ?? expense.created_at))
  .reduce(
    (sum,expense)=>sum + Number(expense.total_amount ?? expense.totalAmount ?? expense.amount ?? expense.amount_paid ?? 0),0
  )
)
const purchasesTotal = computed(()=>
purchaseRows.value
.filter((purchase)=> isInAppliedRange(purchase.date_added ?? purchase.pay_date ?? purchase.created_at))
.reduce(
  (sum,purchase)=>sum + Number(purchase.total_buy_price ?? purchase.total_amount ?? 0),0
))

function formatMoney(amount){
  return Number(amount || 0).toLocaleString('en-UG');
}

function applyDateFilter(){
  if(!fromDate.value || !toDate.value){
    toast.error('Choose both Dates');
  }
  if(fromDate.value  > toDate.value){
    toast.error('The from date must be before the To Date');
    return;
  }
  appliedFrom.value = fromDate.value;
  appliedTo.value = toDate.value;
}
//chart state to the frontend
const popularMonth = ref(today.slice(0,7));//starts the current month in the format yyyy-mm
const topProducts =ref([])
const loadingTopProducts =ref(false);

//function to call the backend endpoint
async function fetchTopProducts(){
  loadingTopProducts.value = true;

  try{
    const {data} = await api.get('/dashboard/top-products',{
      params: {
        month: popularMonth.value,//should send the selected month
      },
    });
    topProducts.value = Array.isArray(data)? data: [];
  }catch(error){
    console.error('Couldnt load popular products',error);
    toast.error('Failed to load popular products');
  }finally{
    loadingTopProducts.value = false;
  }
}
//calculate the month top products
const highestSoldQuantity = computed(()=> 
  Math.max(
    ...topProducts.value.map((product)=> Number(product.quantity_sold) || 0),1//each bar will use this to scale againt the highest most sold product
  ))
//number the vertical axis should have 0 at the bottom and the highest at the top
const yTicks = computed(()=>
   [0,0.25,0.50,0.75,1].map((fraction)=>({
  value: Math.round(highestSoldQuantity.value * fraction),
  percent: fraction * 100,
  }))
);
//get the height of the bar
const barHeight = (product) => `${(Number(product.quantity_sold) / highestSoldQuantity.value) * 100}%`;

const selectedMonthLabel = computed(() => {
  const [year, month] = popularMonth.value.split('-').map(Number);

  return new Intl.DateTimeFormat('en-UG', {
    month: 'long',
  }).format(new Date(year, month - 1, 1));
});

//tabs for the monthly analysis 
const tabs = [
  {key: 'sales' , label: 'Sales'},
  {key: 'expenses', label: 'Expenses'}
]
const activeTab = ref('sales');


//canvas reference and chart variable
const monthlySalesCanvas = ref(null)
let monthlySalesChart = null;

//prepare the last six months of sales data
function getMonthlySalesData(){
  const months = [];
  const totalsByMonth = new Map();
  const now = new Date();


  //create the current month and 5 months before it
  for( let offset = 5; offset >= 0; offset--){
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2,'0')}`;
    const label = new Intl.DateTimeFormat('en-UG',{
      month: 'short',
      year: 'numeric',
    }).format(date);

    months.push({key,label})
    totalsByMonth.set(key,0);
  }

  //add each sale amount to its month
  for(const sale of salesRows.value){
    const saleDate = String(
      sale.date_added ?? sale.pay_date ?? sale.created_at ?? ''
    ).slice(0,10);

    const monthkey = saleDate.slice(0,7);
    if(!totalsByMonth.has(monthkey)) continue;

    const amount = Number(sale.total_cost ?? sale.cartTotal ?? 0);
    totalsByMonth.set(monthkey, totalsByMonth.get(monthkey) + amount);
  }

  return {
    labels: months.map((month)=>month.label),
    values: months.map((month)=>totalsByMonth.get(month.key)),
  };
}
//create the line chart 
async function drawMonthlySalesChart(){
  await nextTick();

  const canvas = monthlySalesCanvas.value;
  if(!canvas) return;

  //destroy the prevois chart before drawing another on the same chart
  monthlySalesChart?.destroy();

  const {labels,values} = getMonthlySalesData();

  monthlySalesChart = new Chart(canvas,{
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Sales',
          data: values,
          borderColor: '#059669',
          backgroundColor: 'rgba(5,150,105,0.12)',
          borderWidth: 3,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: '#059669',
          fill: true,
          tension: 0.3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          callbacks: {
            label: (context)=>
            `Sales: UGX ${Number(context.parsed.y).toLocaleString('en-UG')}`,
          },
        },
      },
          scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: (value)=>
          `UGX ${Number(value).toLocaleString('en-UG')}`,
        },
      },
      x: {
      grid: {
        display: false,
      },
    },
  },
},
  })
}
//redraw the sales load or the sales tab is selected
watch ([salesRows,activeTab],
  async ()=>{
    if(activeTab.value === 'sales'){
      await drawMonthlySalesChart();
    }else{
      monthlySalesChart?.destroy();
      monthlySalesChart = null;
    }
  },
  { flush: 'post', immediate: true }
)

onBeforeUnmount(() => {
  monthlySalesChart?.destroy();
  monthlySalesChart = null;
});
</script>

<template>
  <div class="flex flex-col space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-xl text-gray-700 text-semibold gap-2 flex items-center ">
         <Calendar class="w-4 h-4"/> Today's Analysis
        </h2>
        <p class="mt-1 text-xl text-blue-600 font-semibold">{{ currentDate }}</p>
      </div>
      <div class="mt-4 flex items-end gap-3">
        <label class="flex flex-col gap-1 text-sm font-medium text-gray-700">
            From
          <input type="date" v-model="fromDate" class="w-full max-w-[200px] rounded-sm border border-gray-400 px-4 py-2 text-xs">
        </label>
        <label class="flex flex-col gap-1 text-sm font-medium text-gray-700">
            To
          <input type="date" v-model="toDate" class="w-full max-w-[200px] rounded-sm border border-gray-400 px-4 py-2 text-xs">
        </label>
        <div class=" flex flex-col">
          <button type="button" 
          @click="applyDateFilter"
          class="border border-gray-200 flex items-center justify-center gap-2 px-5 py-2 rounded-sm bg-emerald-600 text-white transition hover:bg-emerald-700 focus:oubtline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer font-medium">
          <Funnel class="w-4 h-4"/>Filter</button></div>
      </div>
    </div>
    <div class="mt-2 grid grid-cols-3 gap-3">
      <div @click="goTo('/viewsales')"
       class="group flex items-center justify-between border border-gray-200 bg-white p-4 shadow-sm rounded-sm cursor-pointer transition-colors hover:bg-green-500">
        <div>
          <h2 class="text-gray-500 transition-colors group-hover:text-white">Sales</h2>
          <p class="text-xl text-gray-600 transition-colors group-hover:text-white"> {{ formatMoney(salesTotal) }} UGX</p>
        </div>
        <div class="relative isolate overflow-hidden rounded-full bg-emerald-100 p-3">
          <span class="absolute inset-0 -translate-y-full bg-emerald-500 transition-transform duration-300 ease-out group-hover:translate-y-0"></span>
          <Banknote class="relative z-10 h-8 w-8 text-emerald-700 transition-colors duration-300 group-hover:text-white" />
        </div>
      </div>
      <div  @click="goTo('/purchases')"
      class="group flex items-center justify-between border border-gray-200 bg-white p-4 shadow-sm rounded-sm cursor-pointer transition-colors hover:bg-green-500">
        <div>
          <h2 class="text-gray-500 transition-colors group-hover:text-white">Purchases</h2>
          <p class="text-xl text-gray-600 transition-colors group-hover:text-white"> {{ formatMoney(purchasesTotal) }} UGX</p>
        </div>
        <div class="relative isolate overflow-hidden rounded-full bg-emerald-100 p-3">
          <span class="absolute inset-0 -translate-x-full bg-emerald-500 transition-transform duration-300 ease-out group-hover:translate-x-0"></span>
          <ScanBarcodeIcon class="relative z-10 h-8 w-8 text-emerald-700 transition-colors duration-300 group-hover:text-white" />
        </div>
      </div>
      <div @click="goTo('/expenses')"
      class="group flex items-center justify-between border border-gray-200 bg-white p-4 shadow-sm rounded-sm cursor-pointer transition-colors hover:bg-green-500">
        <div>
          <h2 class="text-gray-500 transition-colors group-hover:text-white">Expenses</h2>
          <p class="text-xl text-gray-600 transition-colors group-hover:text-white">{{formatMoney(expenseTotal)}} UGX</p>
        </div>
        <div class="relative isolate overflow-hidden rounded-full bg-emerald-100 p-3">
          <span class="absolute inset-0 -translate-y-full bg-emerald-500 transition-transform duration-300 ease-out group-hover:translate-y-0"></span>
          <Tag class="relative z-10 h-8 w-8 text-emerald-700 transition-colors duration-300 group-hover:text-white" />
        </div>
      </div>
    </div>
    <!-- Expired stock summary -->
    <div class="w-full bg-white px-5 py-2 border border-gray-300 rounded-sm">
      <div class="flex items-center justify-center text-gray-700 text-xl">
        <h2 class="font-medium">Expiry Summary Report</h2>
      </div>
      <div class="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <div @click="goTo('/expiredstock')" class="  cursor-pointer flex items-center justify-between rounded-lg border border-red-100 bg-white p-4 transition-transform duration-200 ease-out hover:scale-90">
          <div>
            <h2 class="group text-sm font-medium text-red-600 ">Expired Batches</h2>
            <p class="text-xl font-semibold text-gray-700">{{ expiredBatchesCount }} batches</p>
          </div>
          <div class="rounded-full bg-red-100 p-3 text-red-600">
            <CircleAlert class="h-5 w-5" />
          </div>
        </div>
        <div @click="goTo('/expiredstock?range=14')" class=" cursor-pointer flex items-center justify-between rounded-lg border border-green-100 bg-white p-4 transition-transform duration-200 ease-out hover:scale-90">
          <div>
            <h2 class="text-sm font-medium text-green-600 ">Within 14 Days</h2>
            <p class="text-xl font-semibold text-gray-700 ">{{ expiringWithin14Days }} batches</p>
          </div>
          <div class="rounded-full bg-green-100 p-3 text-green-600">
            <Calendar class="h-5 w-5" />
          </div>
        </div>
        <div @click="goTo('/expiredstock?range=30')" class=" cursor-pointer flex items-center justify-between rounded-lg border border-blue-200 bg-white p-4 transition-transform duration-200 ease-out hover:scale-90 ">
          <div>
            <h2 class="text-sm font-medium text-blue-500 ">Within 30 Days</h2>
            <p class="text-xl font-semibold text-gray-700 ">{{ expiringWithin30Days }} batches</p>
          </div>
          <div class="rounded-full bg-blue-100 p-3 text-blue-600">
            <Calendar class="h-5 w-5" />
          </div>
        </div>
      </div>
    </div>

    <!--bar charts-->
    <div class="grid grid-cols-2 gap-2">
      <div class="bg-white rounded-sm border border-gray-200 p-4">
        <div class="flex w-full justify-center items-center">
          <h2 class="w-full text-center text-lg text-gray-700">Products on Demand</h2>
        </div>
        <p v-if="loadingTopProducts" class="mt-4 text-xs text-gray-400 text-center">
            Loading products...
        </p>
        <p v-else-if="topProducts.length === 0"
          class="mt-4 text-xs text-gray-500 text-center">
          No products were sold in this Month
        </p>
        <div v-else class="mt-5 flex gap-2">
          <!--vertical axis-->
          <div class="flex h-64 w-5 shrink-0 items-center justify-center">
            <span class="-rotate-90 whitespace-nowrap text-xs text-gray-500">Quantity Sold</span>
          </div>
          <!--vertical axis numbers-->
          <div class="relative h-64 w-10 shrink-0">
            <span v-for="tick in yTicks" :key="tick.percent"
            class="absolute right-2 translate-y-1/2 text-xs text-gray-500 "
            :style="{
              bottom: tick.percent + '%'
            }">
            {{ tick.value }}
            </span>
          </div>
          <!--horizontal-->
          <div class="min-w-0 flex-1 overflow-x-auto">
            <div class="min-w-max">
              <div class="relative h-64 border-b border-l border-gray-300">
                <div
                  v-for="tick in yTicks"
                  :key="'line-' + tick.percent"
                  class="absolute inset-x-0 border-t border-gray-300"
                  :style="{ bottom: tick.percent + '%' }"
                ></div>
                <div class="absolute inset-0 flex items-end justify-around gap-3 px-3">
                  <div
                    v-for="product in topProducts"
                    :key="product.product_name"
                    class="flex h-full w-20 shrink-0 items-end justify-center"
                  >
                    <div
                      class="relative w-20  bg-emerald-500 transition-all duration-500"
                      :style="{ height: barHeight(product) }"
                    >
                      <span class="absolute inset-x-0 -top-5 text-center text-xs text-gray-600">
                        {{ product.quantity_sold }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div class="flex justify-around gap-3 px-3 pt-2">
                <span
                  v-for="product in topProducts"
                  :key="'name-' + product.product_name"
                  class="w-16 shrink-0 truncate text-center text-xs text-gray-700"
                  :title="product.product_name"
                >
                  {{ product.product_name }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-4 flex items-center justify-center gap-3 border-t border-gray-100 pt-3">
          <p class="text-xs text-gray-600">
            Current Month: <span class="font-semibold text-gray-800">{{ selectedMonthLabel }}</span>
          </p>

          <input
            v-model="popularMonth"
            type="month"
            aria-label="Select chart month"
            @change="fetchTopProducts"
            class="rounded-sm border border-gray-300 px-3 py-2 text-xs"
          />
        </div>
      </div>
      <div class="bg-white rounded-sm border border-gray-200 p-4">
        <div class="flex w-full justify-center items-center">
          <h2 class="w-full text-center text-lg text-gray-700">Monthly Analysis</h2>
        </div>
        <div class="w-full flex">
          <button v-for="tab in tabs" :key="tab.key"
            type="button"
            @click="activeTab = tab.key"
            class="flex-1 bg-green-700 py-3 text-sm tracking-wide cursor-pointer font-medium transition-colors "
            :class="activeTab === tab.key 
              ? 'bg-green-700 text-white text-lg'
              :'bg-transparent text-black hover:text-blue-500'">
              {{ tab.label }}
          </button>
        </div>
        <div v-if="activeTab === 'sales'" class="relative mt-4 h-72 w-full">
        <canvas ref="monthlySalesCanvas"></canvas>
        </div>

        <p v-else class="mt-4 text-sm text-gray-500 text-center">
          Add expense data to display the Expenses chart.
        </p>
      </div>
    </div>
  </div>
</template>
