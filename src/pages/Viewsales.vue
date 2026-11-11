<script setup>
import {ref, reactive, onMounted,computed} from 'vue';
import api from '@/lib/api';
import toast from '@tsirosgeorge/toastnotification';
import { Banknote, Eye, Printer, Trash2 , Check, X, CircleCheck} from 'lucide-vue-next';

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
    if(!sales.value) return;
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
    || amount > selectedSale.value.balanceDue || !payForm.payment_option;
});

async function submitPayment(){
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
    }catch(error){
        console.error('Failed to complete sale payment',error);
        toast.error('Failed to complete sale payment');
    }finally{
        paying.value = false;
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

            <div class="mt-2 bg-white rounded-sm overflow-x-auto shadow-sm">
                <table class="text-left w-full text-xs">
                    <thead class=" border-b border-gray-200 text-gray-600 text-sm text-center">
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
                        <tr v-for="(s, index) in sales" :key="s.id" class="text-xs text-gray-500 text-center">
                            <td class="px-4 py-3 font-medium">{{ index + 1 }}</td>
                            <td class="px-4 py-3 font-medium">{{ s.transactionId }}</td>
                            <td class="px-4 py-3 font-medium">{{ s.customer }}</td>
                            <td class="px-4 py-3 font-medium">{{ s.cartTotal }}</td>
                            <td class="px-4 py-3 font-medium">
                                <span :class="isFullyPaid(s) ? 'text-green-500':'text-red-500'">
                                      {{ s.amountPaid ?? s.amount_paid ?? 0 }}
                                </span>
                              </td>
                            <td class="px-4 y-3 font-medium ">
                                <span v-if="Number(s.balance)">{{(s.balance)}}</span>
                                    <button v-if="Number(s.balance)"
                                     @click="openPayModal(s)"
                                    type="button"
                                    class="flex items-center gap-2 px-2 py-1 rounded-sm bg-[#0b0b45] text-white cursor-pointer">
                                    <Banknote class="w-3 h-3"/>Pay
                                </button>
                                <span v-else class="text-green-600 inline-flex items-center gap-1 font-medium text-xs">
                                    <Check class="w-4 h-4"/>Paid
                                </span>
                            </td>
                            <td class="px-4 py-3 font-medium">{{ dateOf(s) }}</td>
                            <td class="px-4 py-3 font-medium">{{ s.addedBy }}</td>
                            <td class="px-4 py-3 font-medium inline-flex items-center ">
                                <button type="button"
                                    @click=""
                                    class="flex items-center px-2 py-2 rounded-l-sm bg-[#0b0b45] text-white cursor-pointer">
                                    <Eye class="w-4 h-4"/>
                                </button>
                                <button type="" 
                                    @clcick=""  
                                    class="flex items-center px-2 py-2  bg-blue-800 text-white cursor-pointer">
                                    <Printer class="w-4 h-4"/>
                                </button>
                                   <button type="" 
                                    @clcick=""  
                                    class="flex items-center px-2 py-2 rounded-r-sm bg-red-800 text-white cursor-pointer">
                                    <Trash2 class="w-4 h-4"/>
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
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
                            :disabled="payInvalid || paying"
                            class="rounded-sm border border-gray-300 bg-green-500 px-4 py-2 text-white cursor-pointer text-sm flex items-center justify-center gap-2">
                           <CircleCheck class="w-4 h-4"/> {{ paying ? 'Submitting':'Submit' }}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>