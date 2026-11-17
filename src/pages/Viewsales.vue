<script setup>
import {ref, reactive, onMounted,computed,watch} from 'vue';
import api from '@/lib/api';
import toast from '@tsirosgeorge/toastnotification';
import { Banknote, Eye, Printer, Trash2 , Check, X, CircleCheck, CircleX} from 'lucide-vue-next';
import { printReceipt } from '@/lib/printReceipt';

const sales = ref([]);
const loading = ref(false);
const showPayModal = ref(false);
const selectedSale = ref(null);
const customers = ref([]);
const selectedCustomer = ref(null);
const useCustomer = ref(false);
const showCustomerForm = ref(false);
const paymentOptions = ref([]);
const paymentOptionsLoading = ref(false);
const paying =  ref(false);
const showViewModal = ref(false);

//pagination state 
const currentPage = ref(1);
const pageSize = ref(10);
const pageOptions = [10,25,50,100,150,200];


const payForm = reactive({
    amount_paid:'',
    payment_option:'',
    pay_date:'',
    balance:'',

})
onMounted(()=>{
    fetchSales();
    fetchPaymentOptions();
})
async function fetchSales(){
    loading.value = true;

    try{
        const {data} = await api.get('/sales');
        sales.value = data;
    }catch(error){
        console.error('Error fetching sales:',error);
        toast.error('Failed to fetch sales data. Please try again later.');
    }finally{
        loading.value = false;
    }
}
 function openPayModal(sale){
    selectedSale.value = sale;
    payForm.amount_paid = '';
    payForm.payment_option = '';
    payForm.pay_date = todayLocal();
    showPayModal.value = true;
 }

 function closePayModal() {
     showPayModal.value = false;
     selectedSale.value = null;
     payForm.amount_paid = '';
     payForm.payment_option = '';
     payForm.pay_date = '';
 }

function todayLocal(){
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

const dateOf = (m) => m.dateAdded ?? m.pay_date ?? m.created_at?.slice(0,10) ?? ''; 

function isFullyPaid(sale){
    const total = Number(sale.total_cost ?? sale.cartTotal);
    const paid = Number(sale.amountPaid ?? sale.amount_paid ?? 0);

    return Number.isFinite(total) && total > 0 && Number.isFinite(paid) && paid >= total;
}

//pick the total from the server
const totalAmount= computed(()=> Number(selectedSale.value?.cartTotal ?? selectedSale.value?.total_cost ?? 0));
const balanceDue = computed(()=>Number(selectedSale.value?.balance ?? 0));//what the customer has to pay 

const balanceAfterPay = computed(()=>Math.max(
    balanceDue.value - Number(payForm.amount_paid || 0),0
))
 async function fetchPaymentOptions(){
    paymentOptionsLoading.value = true;

    try{
        const {data} = await api.get('/paymentOptions');
        paymentOptions.value = Array.isArray(data) ? data : data?.data ?? [];
    }catch(error){
        console.error('Failed to fetch payment options',error);
        toast.error('Failed to fetch payment options');
    }finally{
        paymentOptionsLoading.value = false;
    }
}

const payInvalid = computed(()=>{
    const amount =  Number(payForm.amount_paid);
    return !selectedSale.value || !Number.isFinite(amount) || amount <=0 
    || amount > balanceDue.value || !payForm.payment_option;
});

async function submitPayment(){
    if(!payForm.payment_option){
        toast.error('Please enter a payment method to proceed.');
        return;
    }
    if(payInvalid.value){
        toast.error('Enter a valid amount not above the balance to make payment');
        return;
    }
    paying.value = true;
    try{
        const response = await api.post(`/sales/${selectedSale.value.id}/payments`,{
            amount_paid:Number(payForm.amount_paid),
            payment_option:payForm.payment_option,
            pay_date:payForm.pay_date,
        });
        if(response?.status === 204 || response?.status === 200){
            toast.success('Updated Sale Payment');
        }
        closePayModal();
        await fetchSales();
    }catch(error){
        console.error('Failed to complete sale payment',error);
        toast.error('Failed to complete sale payment');
    }finally{
        paying.value = false;
    }
}
//pagination logic and fucntions
const totalPages = computed(()=> Math.ceil(sales.value.length / pageSize.value ) || 1);

const paginatedSales = computed(()=>{
    const start = (currentPage.value -1) * pageSize.value
    return sales.value.slice(start, start + pageSize.value)
})

const visiblePageNumbers = computed(()=>
    Array.from({length:totalPages.value},(_,i)=>(i + 1))//i meaning the zero based index so adding 1 makes the page number satart at 1 
)
//watch fucntion to reset to page 1 when the result changes
watch([pageSize,()=> sales.value.length],()=>{
    currentPage.value = 1;
})

function goToPage(page){
    if(page < 1 || page > totalPages.value) return 
    currentPage.value = page;
}//view modal
async function openView(sale){
    try{
        const {data} = await api.get(`/sales/${sale.id}`);
        saleDetails.value = data;
        showViewModal.value = true;
    }catch(error){
        console.error('Failed to fetch sale items',error);
        toast.error('Failed to fetch sale items');
    }
}
function closeViewModal(){
    saleDetails.value = null;
    showViewModal.value = false
}

//sell total 
//delete transaction modal
const saleToDelete = ref(null)
const deleting = ref(false)
const showDeleteModal = ref(false)


function openDeleteModal(sale){
    saleToDelete.value = sale;
    showDeleteModal.value = true;
}

function closeDeleteModal(){
    saleToDelete.value = null;
    showDeleteModal.value = false;
}
async function confirmDelete(){
  if(!saleToDelete.value ) return;

  deleting.value = true;
  try{
    await api.delete(`/sales/${saleToDelete.value.id}`);
    toast.success('Sale Transaction deleted successfully');
    closeDeleteModal();
    await fetchSales();
  }catch(error){
    console.error('Failed to delete sale transaction from sales list',error);
    toast.error('Failed to delete sale transcation from sales list.');
  }finally{
    deleting.value = false;
  }
}//sell price logic
const saleDetails = ref(null)
const money = (value)=>Number(value || 0).toLocaleString();


const sellPrice = computed(()=>
(saleDetails.value?.items ?? []).reduce(
    (sum,item)=>sum + Number(item.sell_price || 0),
    0)
);
const buyPrice = computed(()=>
(saleDetails.value?.items ?? []).reduce(
    (sum,item)=>sum + Number(item.buy_price || 0),
    0)
);
const profit = computed(()=>
(saleDetails.value?.items ?? []).reduce(
    (sum,item)=>sum + Number(item.profit || 0),
    0)
);
const user = ref({ name: '', pharmacy_name: '' });

async function loadUser() {
    try {
        const { data } = await api.get('/user');      // your /user route returns name and pharmacy_name
        user.value = data;
    } catch (error) {
        console.error('Failed to load user', error);
    }
}
onMounted(loadUser);
//fetching the sale and calling the printer
async function printSale(sale){
    try{
        const {data} = await api.get(`/sales/${sale.id}`);

        printReceipt({
            shopName:user.value.pharmacy_name || 'Pharmacy',
            printedBy:user.value.name,
            items: (data.items || []).map((item)=>({
                name:item.medicine_name,
                quantity:item.quantity,
                unit:item.unit_name,
                total:Number(item.sell_price),
            })),
            total: Number(data.total_cost || sale.total_cost || data.cartTotal || 0),
            paid:Number(data.amount_paid || data.amountPaid || sale.amount_paid ||sale.amountPaid||0),
            balance:Number(data.balance || sale.balance|| 0),
            payment_option:data.payment_option || '-',
        });
    }catch(error){
        console.error('Failed to print sale receipt',error);
        toast.error('failed to load sale receipt');
    }
}
</script>
<template>
    <div class="min-h-screen w-full">
        <div class="h-full flex flex-col  pb-10 p-2">
            <div class="flex items-center justify-between p-4">
                <div>
                    <h2 class="font-medium text-sm flex items-center uppercase gap-2">View Sales</h2>
                </div>
                    <div class="font-medium text-sm">
                        <router-link to="/dashboard" class="cursor-pointer text-black">Dashboard</router-link>
                        <span class="text-gray-400">/ View Sales</span>
                    </div>
            </div>

            <div class="mt-2 bg-white rounded-sm  shadow-sm">
                <div class="flex items-center  gap-2 text-xs text-gray-900 px-4 pt-4 pb-4">
                    <span>Show</span>
                    <select v-model="pageSize" class="rounded-sm px-4 py-2 text-xs w-auto border border-gray-200 text-gray-500">
                        <option  v-for="size in pageOptions" :key="size" :value="size">
                            {{ size }}
                        </option>
                    </select>
                    <span>entries</span>
                </div>
                <table class="text-left w-full text-xs">
                    <thead class=" border-b border-gray-200 text-gray-600  font-semibold text-center">
                        <tr>
                            <th class="px-2 py-1 font-semibold">#</th>
                            <th class="px-2 py-1 font-semibold">Trans ID</th>
                            <th class="px-4 py-3 font-semibold">Customer</th>
                            <th class="px-4 py-3 font-semibold">Total Cost</th>
                            <th class="px-4 py-3 font-semibold">Amount Paid</th>
                            <th class="px-2 py-1 font-semibold">Balance</th>
                            <th class="px-4 py-3 font-semibold">Date Added</th>
                            <th class="px-4 py-3 font-semibold">Added By</th>
                            <th class="px-4 py-3 font-semibold">Actions</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr v-if="loading">
                            <td class="px-4 py-12 text-center" colspan="9">Loading sales data...</td>
                        </tr>
                        <tr v-else-if="sales.length === 0">
                            <td class="px-4 py-12 text-center" colspan="9">No sales data available.</td>
                        </tr>
                        <tr v-for="(s, index) in paginatedSales" :key="s.id" class="text-xs text-gray-500 text-center">
                            <td class="px-4 py-6 font-medium">{{ index + 1 }}</td>
                            <td class="px-4 py-6 font-medium">{{ s.transactionId }}</td>
                            <td class="px-4 py-6 font-medium">{{ s.customer }}</td>
                            <td class="px-4 py-6 font-medium">{{ s.cartTotal }}</td>
                            <td class="px-4 py-6 font-medium">
                                <span :class="isFullyPaid(s) ? 'text-green-500':'text-red-500'">
                                      {{ s.amountPaid ?? s.amount_paid ?? 0 }}
                                </span>
                              </td>
                            <td class="px-2 py-6 text-center align-middle">
                                <div class="flex flex-col items-center justify-center gap-2">
                                    <span v-if="Number(s.balance)" class="font-medium">{{ s.balance }}</span>
                                    <button v-if="Number(s.balance)"
                                        @click="openPayModal(s)"
                                        type="button"
                                        class="inline-flex items-center justify-center gap-2 rounded-sm bg-[#0b0b45] px-2 py-1 text-white cursor-pointer">
                                        <Banknote class="w-3 h-3" />Pay
                                    </button>
                                    <span v-else class="inline-flex items-center justify-center gap-1 font-medium text-xs text-green-600">
                                        <CircleCheck class="w-4 h-4" />Paid
                                    </span>
                                </div>
                            </td>
                            <td class="px-4 py-6 font-medium">{{ dateOf(s) }}</td>
                            <td class="px-4 py-6 font-medium">{{ s.addedBy }}</td>
                            <td class="px-4 py-6 font-medium inline-flex items-center ">
                                <button type="button"
                                    @click="openView(s)"
                                    class="flex items-center px-2 py-2 rounded-l-sm bg-[#181891] text-white cursor-pointer">
                                    <Eye class="w-4 h-4"/>
                                </button>
                                <button type="button" 
                                    @click="printSale(s)"  
                                    class="flex items-center px-2 py-2  bg-blue-500 text-white cursor-pointer">
                                    <Printer class="w-4 h-4"/>
                                </button>
                                   <button type="button" 
                                    @click="openDeleteModal(s)"  
                                    class="flex items-center px-2 py-2 rounded-r-sm bg-red-500 text-white cursor-pointer">
                                    <Trash2 class="w-4 h-4"/>
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
                <div class="flex items-center justify-end px-4 py-3 rounded-sm bg-white text-xs text-gray-500 gap-2">
                    <div class="flex items-center gap-2">
                        <span>Page {{ currentPage }} of {{ totalPages }}</span>
                    </div>
                    <button v-for="page in visiblePageNumbers"
                        type="button"
                        @click="goToPage(page)"
                        :class="[
                            'min-w-[28px] rounded-full flex items-center justify-center w-7 h-7 text-xs border cursor-pointer',
                            page === currentPage
                            ?'bg-green-500 text-white border-green-500'
                            :'hover:bg-gray-100 border-gray-300',
                        ]">
                        {{ page }}
                    </button>
                </div>
            </div>

            <!--pay modal-->
            <div v-if="showPayModal" class="fixed inset-0 backdrop-md bg-black/50 flex items-center justify-center z-50 p-4">
                <div class="bg-white rounded-sm max-w-2xl w-full max-h-[80vh] shadow-sm overflow-y-auto space-y-4 p-5">
                    <div class="flex items-center justify-between text-sm border-b border-gray-200 pb-3">
                        <h2 class="text-xl font-semibold text-gray-700">Balance Payment</h2>
                        <button type="button" @click="closePayModal" aria-label="Close payment dialog" class="text-gray-400 cursor-pointer">
                            <X class="w-4 h-4"/>
                        </button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                            <label for="" class="block text-sm font-medium text-gray-600">Total Amount</label>
                            <input type="number" :value="totalAmount" readonly class=" text-xs bg-gray-100 mt-2 border border-gray-200 px-3 py-2 rounded-sm w-full" >
                        </div>
                        <div>
                            <label for="" class="block text-sm font-medium text-gray-600">Amount Received</label>
                            <input type="number"
                            v-model.number="payForm.amount_paid"
                            min="1"
                            :max="balanceDue"
                            class="mt-2 border border-gray-200 px-3 py-2 rounded-sm w-full text-xs" >
                        </div>
                        <p class="text-red-500 text-xl mt-2">Balance: <span class="text-red-500">{{ balanceAfterPay.toLocaleString() }}</span></p>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                            <label for="payment-method" class="block text-sm font-medium text-gray-600">Payment Option</label>
                            <select v-model="payForm.payment_option" name="payment-method" id="payment-method" class="block text-xs mt-2 border border-gray-200 px-3 py-2 rounded-sm w-full cursor-pointer">
                                <option disabled value="">Select Option</option>
                                <option v-for="pay in paymentOptions" :key="pay.id ?? pay.name" :value="pay.name">
                                    {{ pay.name }}
                                </option>
                            </select>
                        </div>
                        <div>
                            <label for="pay-date" class="block text-sm font-medium text-gray-600">Pay Date</label>
                            <input type="date" 
                            v-model="payForm.pay_date" 
                            :min="todayLocal()"
                            class="w-full rounded-sm border border-gray-200 px-3 py-2 text-xs mt-2 cursor-pointer">
                        </div>
                    </div>
                    <div class="flex items-center justify-end border-t border-gray-200 p-4 gap-2">
                        <button type="button"
                            @click="closePayModal"
                            class="rounded-sm border border-gray-300 bg-gray-600 px-4 py-2 text-white hover:bg-gray-700 cursor-pointer text-sm">
                            Cancel
                        </button>
                        <button type="button"
                            @click="submitPayment"
                            :disabled=" paying"
                            class="rounded-sm border border-gray-300 bg-green-500 px-4 py-2 text-white cursor-pointer text-sm flex items-center justify-center gap-2">
                           <CircleCheck class="w-4 h-4"/> {{ paying ? 'Submitting':'Submit' }}
                        </button>
                    </div>
                </div>
            </div>

            <!-- view modal-->
             <div v-if="showViewModal" class="fixed inset-0 bg-black/50 backdrop-md z-50 p-4 flex items-center justify-center">
                <div class="bg-white rounded-sm max-w-3xl w-full max-h-[80vh] shadow-sm space-y-4 overflow-y-auto p-7">
                    <div class="flex items-center justify-between border-b border-gray-200 pb-3">
                        <p class="text-sm text-gray-900 font-semibold">View Sale Details</p>
                        <button type="button" class="text-gray-500"
                        @click="closeViewModal"><X class="w-4 h-4 cursor-pointer"/></button>
                    </div>
                    <table class="w-full text-xs text-left text-center">
                        <thead class="border-b border-gray-200">
                            <tr>
                                <th class="px-4 py-3 font-semibold">#</th>
                                <th class="px-4 py-3 font-semibold">Product</th>
                                <th class="px-4 py-3 font-semibold">Unit sold</th>
                                <th class="px-4 py-3 font-semibold">Quantity</th>
                                <th class="px-4 py-3 font-semibold">Total Prices</th>
                                <th class="px-4 py-3 font-semibold">Profit</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            <tr v-for="(item, index) in saleDetails.items" :key="item.id" class="text-gray-500" colspan="6">
                                <td class="px-4 py-3 font-semibold">{{ index + 1 }}</td>
                                <td class="px-4 py-3 font-semibold">{{ item.medicine_name }}</td>
                                <td class="px-4 py-3 font-semibold">{{ item.unit_name }}</td>
                                <td class="px-4 py-3 font-semibold">{{ item.quantity }}</td>
                                <td class="px-4 py-3 text-sm font-medium">
                                    <div class="text-red-600">Sell Price : 
                                        <span class="gap-2 inline-flex items-center">
                                            <span>UGX</span>
                                            <span> {{ money(item.sell_price) }} </span>
                                        </span>
                                    </div>
                                    <div class="text-blue-600">Buy Price :
                                        <span class="gap-2 inline-flex items-center">
                                            <span>UGX</span>
                                            <span> {{ money(item.buy_price) }}</span>
                                        </span>
                                    </div>
                                </td>
                                <td class="px-4 py-3 font-semibold text-green-500">
                                    <span class="gap-2 inline-flex items-center ">
                                        <span>UGX</span>
                                        <span>{{ money(item.profit) }}</span>
                                    </span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
              
                    <div class="flex items-center justify-end border-t border-gray-200 p-4">
                        <button  type="button"
                            @click="closeViewModal"
                            class="rounded-sm shadow-sm px-4 py-2 cursor-pointer bg-red-500 border text-white text-xs flex items-center gap-2" 
                           ><CircleX class="w-4 h-4"/>Close
                        </button>
                    </div>
                </div>
             </div>
             <!-- delete modal-->
              <div v-if="showDeleteModal" class="fixed inset-0 z-50 backdrop-md bg-black/50 p-4 flex items-center justify-center">
                <div class="bg-white rounded-sm max-w-2xl space-y-4 w-full max-h-[80vh] shadow-sm overflow-y-auto p-5">
                    <div class="flex items-center justify-between text-sm font-medium text-gray-700 border-b border-gray-200">
                        <h2 class="text-lg font-medium ">Delete Transaction?</h2>
                        <button type="button"
                            @click="closeDeleteModal" 
                            class="text-gray-500"><X class="w-4 h-4 cursor-pointer"/>
                        </button>
                    </div>
                    <p class="my-4 text-gray-500 text-sm">
                        Are you sure you want to delete this transaction: <span class="text-gray-900 font-semibold">{{ saleToDelete?.transactionId }}?</span>
                        This will affect payment and the stock records and this action cant be undone!.
                    </p>
                    <div class="flex items-center justify-end border-t border-gray-200  gap-2 p-4">
                        <button type="button"
                            @click="closeDeleteModal"
                            class="rounded-sm px-4 py-2 text-white bg-gray-500 cursor-pointer text-sm ">
                            Cancel
                        </button>
                        <button type="button"
                            @click="confirmDelete" 
                            :disabled="deleting"
                            class="text-white bg-red-500 rounded-sm px-4 py-2 cursor-pointer text-sm shadow-sm flex items-center gap-2">
                            <CircleCheck class="w-4 h-4"/>  
                            {{ deleting ? 'Deleting...':'Yes' }}
                        </button>
                    </div>
                </div>
              </div>
        </div>
    </div>
</template>