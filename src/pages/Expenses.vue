<script setup>
import {ref, onMounted,reactive, computed} from 'vue';
import api from '@/lib/api';
import toast from '@tsirosgeorge/toastnotification';
import {  Trash2 , Eye, Banknote,X, CircleCheck,Check, SquarePen} from 'lucide-vue-next';

const expenses = ref([])
const paymentOptions = ref([])//payment methods
const categoryExpenses = ref([])//categories for expenses
const saving = ref(false)
const paying = ref(false)
const loading = ref(false)
const deleting = ref(false)
const ExpenseToDelete = ref(false)
const isEditingForm = ref(false)
const editingID = ref(null)
const showViewModal = ref(false)
const showDeleteModal = ref(false)
const showPayModal = ref(false)
const selectedItem = ref(null)

onMounted(async()=>{
    await Promise.all([
        fetchCategoryExpenses(),
        fetchPaymentOptions(),
        fetchExpenses(),
        fetchExpenseItems(),
    ])
})

const payForm = reactive({
    total_amount:'',
    amount_paid: '',
    payment_option:'',
    pay_date:'',
    balance:'',
})

async function fetchCategoryExpenses(){
    loading.value = true;

    try{
        const {data} = await api.get('/expense-category');
        categoryExpenses.value = data;
    }catch(error){
        console.error('Failed to fetch Expense Categories',error);
        toast.error('Failed to fetch Expense Categories');
    }finally{
        loading.value = false
    }
}

async function fetchPaymentOptions(){
    loading.value = true;

    try{
        const {data} = await api.get('/paymentOptions');
        paymentOptions.value = data;
    }catch(error){
        console.error('Failed to fetch payment methods',error);
        toast.error('Failed to fetch payment methods');
    }finally{
        loading.value = false
    }
}


async function fetchExpenses() {
  loading.value = true

  try {
    const { data } = await api.get('/expenses')
    expenses.value = data
  } catch (error) {
    console.error('Failed to fetch expenses', error)
    toast.error(error.response?.data?.message || 'Failed to fetch expenses')
  } finally {
    loading.value = false
  }
}
//fecthing expense items
async function fetchExpenseItems() {
  try {
    const { data } = await api.get('/expense-items');
    expenseItems.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Failed to fetch expense items', error);
    toast.error('Failed to fetch expense items');
  }
}

function openPayModal(item){
    selectedItem.value = item;
    showPayModal.value = true;
    payForm.amount_paid = remainingBalance(item);
    payForm.payment_option = '';
    payForm.balance = '';
    payForm.pay_date = todayLocal();
}
function remainingBalance(expense){
    return Number(
        expense.balance ?? 
        (Number(expense.total_amount ?? 0) - Number(expense.amount_paid ?? 0))
    ) || 0;
}

function closePayModal(){
    selectedItem.value = null;
    showPayModal.value = false;
    payForm.amount_paid = '';
    payForm.payment_option = '';
    payForm.balance = '';
    payForm.pay_date = '';
}
function todayLocal(){
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function expenseDate(expense){
    const value = expense.pay_date ?? expense.created_at ?? expense.date_added;
    return value ? String(value).slice(0, 10) : '—';
}

const payInvalid = computed(()=>{
    const amount = Number(payForm.amount_paid);
    return !selectedItem.value 
    || !Number.isFinite(amount) 
    || amount <= 0 
    || amount > remainingBalance(selectedItem.value)
    || !payForm.payment_option;
})
//submit payment after making payment
async function submitPayment(){
    if (payInvalid.value) {
        toast.error('Enter a valid amount and select a payment method.');
        return;
    }
    paying.value = true

    try{
        const response = await api.post(`/expenses/${selectedItem.value.id}/payments`,{
            amount_paid: Number(payForm.amount_paid),
            payment_option: payForm.payment_option,
            pay_date: payForm.pay_date
        });
        if(response?.status === 204 || response?.status === 200){
            toast.success('Payment Recorded successfully');
        }
        showPayModal.value = false;
        await fetchExpenses();
    }catch(error){
        console.error('Failed to make payment. Try again Later',error);
        toast.error('Failed to make payment. Try again Later');
    }finally{
        paying.value = false
    }
}

const viewExpense = ref(null)
//view modal to preview expense items
async function openViewModal(expense){
    viewExpense.value = expense;
    showViewModal.value = true
    try{
        const {data} = await api.get(`/expenses/${expense.id}`);
        viewExpense.value = data.data ?? data;
    }catch(error){
        console.error('Failed to show Expense Details',error);
        toast.error('Failed to show Expense Details');
    }
}
function closeViewModal(){
    resetForm();
    showViewModal.value = false;
}
const showEditModal = ref(false)
const form = reactive({
    category_name:'',
    item_name:'',
    amount:'',
    description:'',
})
function resetForm(){
    form.category_name = '';
    form.item_name = '';
    form.amount = '';
    form.description = '';
}
function editItem(item){
    form.category_name = item.category_name ?? '';
    form.item_name = item.item_name ?? '';
    form.amount = item.amount ?? '';
    form.description = item.description ?? '';

    isEditingForm.value = true;
    showEditModal.value = true;
    editingID.value = item.id;
}
function cancelEdit(){
    showEditModal.value = false;
    isEditingForm.value = false;
    resetForm();
}

//in the edit form making the model and option to use the same name
const expenseItems = ref([])

//filter item names by the selected category
const filteredExpenseItems = computed(() =>
  expenseItems.value.filter(
    item => item.category_name === form.category_name
  )
);
const itemToDelete = ref(null)
//delete modal of the view modal 
function confirmViewDelete(item){
    itemToDelete.value = item;
    showDeleteModal.value = true
}
function cancelViewDelete(){
    showDeleteModal.value = false
    itemToDelete.value = null
}
//delete modal for the table of the view expense
const showDeleteTableModal = ref(false)
const transactionToDelete = ref(null)
function confirmTableDelete(expense){
    transactionToDelete.value = expense;
    showDeleteTableModal.value = true
}
function cancelTableModal(){
    transactionToDelete.value = null;
    showDeleteTableModal.value = false;
}
//total for the different values , total amount, toal paid and toal balance
const expenseTotals = computed(()=> 
    expenses.value.reduce((totals,expense)=>{//reduce() goes through each expense and gives a total
        const amount = Number(expense.total_amount) || 0;
        const paid = Number(expense.amount_paid) || 0;
        const balance = Number(expense.balance ?? (amount - paid)) || 0;

        totals.amount +=amount;
        totals.paid +=paid;
        totals.balance +=balance;

        return totals;
    },
    {amount: 0 ,paid:0, balance:0}
    )
);
//money formatter
function formatMoney(value){
    const amount = Number(value);
    return new Intl.NumberFormat('en-US',{//uses commas as the thousands separator
        maximumFractionDigits:2,
    }).format(Number.isFinite(amount) ? amount:0);
}
</script>
<template>
    <div class="min-h-screen w-full">
        <div class="h-full max-auto pb-5 p-2">
            <div class="flex items-center justify-between px-2 py-1">
                <div>
                    <h2 class="font-medium uppercase flex items-center gap-2 text-xl">Expenses</h2>
                </div>
                <div class="font-medium text-sm">
                    <router-link to="/dashboard" class="cursor-pointer">Dashboard</router-link>
                    <span class="text-gray-400">/ Expenses</span>
                </div>
            </div>

            <div class="bg-white shadow-sm  mt-4 rounded-sm shadow-sm overflow-x-auto">
                <table class="w-full text-xs text-left min-w-[760px] font-medium">
                    <thead class="tracking-wide border-b border-gray-200 text-gray-600 text-center align-middle">
                        <tr>
                            <th class="px-4 py-3 font-semibold">#</th>
                            <th class="px-4 py-3 font-semibold">Expense ID</th>
                            <th class="px-4 py-3 font-semibold">Total Amount</th>
                            <th class="px-4 py-3 font-semibold">Amount Paid</th>
                            <th class="px-4 py-3 font-semibold">Balance</th>
                            <th class="px-4 py-3 font-semibold">Expense Date</th>
                            <th class="px-4 py-3 font-semibold">Action</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200">
                        <tr v-if="loading">
                            <td class="px-4 py-12 text-center" colspan="7">
                                Loading.....
                            </td>
                        </tr>
                        <tr v-else-if="expenses.length === 0">
                            <td class="px-4 py-12  text-gray-500 text-center text-xs" colspan="7">
                                No Expense Data found
                            </td>
                        </tr>
                        <tr v-for="(expense, index) in expenses" :key="expense.id" class="text-xs text-gray-600 text-center ">
                            <td class="px-4 py-3 font-medium">{{ index + 1 }}</td>
                            <td class="px-4 py-3 font-medium">{{ expense.expenseID }}</td>
                            <td class="px-4 py-3 font-medium">{{ formatMoney(expense.total_amount) }}</td>
                            <td class="px-4 py-3 font-medium">{{ formatMoney(expense.amount_paid) }}</td>
                            <td class="px-4 py-3 text-center align-middle">
                                <div class="flex flex-col items-center justify-center gap-2">
                                    <span v-if="remainingBalance(expense) > 0" class="font-medium text-xs text-red-500">{{ formatMoney(remainingBalance(expense)) }}</span>
                                    <button v-if="remainingBalance(expense) > 0"
                                        @click="openPayModal(expense)"
                                        type="button"
                                        class="inline-flex items-center justify-center gap-2 rounded-sm bg-[#00A86B] px-1 py-2 text-white cursor-pointer">
                                        <Banknote class="w-4 h-4"/>Pay
                                    </button>
                                    <span v-else class="inline-flex items-center gap-1 font-medium text-xs text-green-700">
                                        <Check class="h-4 w-4 [stroke-width:4] "  aria-hidden="true" />
                                        Paid
                                    </span>
                                </div>
                            </td>
                            <td class="px-4 py-3 font-medium">{{ expenseDate(expense) }}</td>
                            <td class="px-4 py-3 flex items-center justify-center">
                                <button type="button"
                                    @click="openViewModal(expense)"
                                    class="px-2 py-2 text-white rounded-sm bg-[#00A86B]  cursor-pointer whitespace-nowrap flex items-center gap-2 text-xs mr-0.5">
                                    <Eye class="w-4 h-4"/>View
                                </button>
                                <span class="gap-4 font-semibold">|</span>
                                <button type="button"
                                @click="confirmTableDelete(expense)"
                                class="bg-red-500 px-2 py-2 rounded-sm shadow-sm text-white font-medium ml-0.5 cursor-pointer">
                                <Trash2 class="w-4 h-4"/>
                                </button>
                            </td>
                        </tr>
                    </tbody>
                    <tfoot v-if="expenses.length" class="border-t-2 border-gray-200">
                        <tr>
                            <td colspan="5" class="px-4 py-3 text-xs text-gray-500">
                                <div class="flex flex-wrap justify-between gap-4 font-medium ">
                                    <span>Total Amount: 
                                        <span class="text-gray-700 font-semibold"> 
                                            {{formatMoney( expenseTotals.amount) }}
                                        </span>
                                    </span>
                                    <span>Total Paid: 
                                        <span class="text-gray-700 font-semibold">
                                            {{ formatMoney(expenseTotals.paid) }}
                                        </span>
                                    </span>
                                    <span>Total Balance: 
                                        <span class="text-gray-700 font-semibold">
                                            {{ formatMoney(expenseTotals.balance) }}
                                        </span>
                                    </span>
                                </div>
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            <!--pay modal-->
            <div v-if="showPayModal" class="fixed inset-0 z-50 top-0 flex items-center justify-center bg-black/50 backdrop-md p-4">
                <div class="bg-white w-full max-w-xl max-h-[80vh] space-y-4 p-5 rounded-sm shadow-sm">
                    <div class="flex items-center justify-between border-b border-gray-200 pb-2">
                        <h3 class="text-xl font-medium text-gray-600">Expense Balance</h3>
                        <button @click="closePayModal"
                        class="text-gray-600 cursor-pointer text-xl">
                        <X class="w-6 h-6"/>
                        </button>
                    </div>
                    <div class="grid grid-cols-1 gap-2">
                        <div>
                            <label for="amount" class="block text-sm font-medium text-gray-600">Balance To Pay</label>
                            <input type="number" v-model="payForm.amount_paid" min="1" :max="remainingBalance(selectedItem)" class="mt-2 rounded-md border border-gray-400 px-3 py-2 w-full">
                        </div>
                        <div>
                            <label for="method" class="block text-sm font-medium text-gray-600">Payment Method</label>
                            <select name="method" id="method" v-model="payForm.payment_option" class="mt-2 rounded-md border border-gray-400 px-3 py-2 w-full">
                                <option disabled value="" >Select method</option>
                                <option v-for="method in paymentOptions" :key="method.id ?? method.name" :value="method.name">
                                    {{ method.name }}
                                </option>
                            </select>
                        </div>
                        <div>
                            <label for="pay" class="block text-sm font-medium text-gray-600">Pay Date</label>
                            <input type="date" v-model="payForm.pay_date" :min="todayLocal()"  class="mt-2 rounded-md border border-gray-400 px-3 py-2 w-full">
                        </div>
                    </div>
                    <div class="mt-2 border-t border-gray-200 flex items-center justify-end gap-2 p-4">
                        <button @click="closePayModal"
                            type="button"
                            class="border border-gray-200 bg-gray-500 text-white cursor-pointer px-4 py-2 rounded-sm text-sm">
                            Cancel
                        </button>
                        <button type="button"
                            @click="submitPayment"
                            class="border border-gray-100 bg-red-500 text-white cursor-pointer px-4 py-2 rounded-sm text-sm flex items-center gap-2 justify-center">
                            <CircleCheck class="w-4 h-4"/>{{ paying ? 'Paying...':'Submit' }}
                            </button>
                    </div>
                </div>
            </div>

            <!--view modal-->
            <div v-if="showViewModal" class="fixed inset-0 top-0 z-50 bg-black/50 backdrop-md flex items-center justify-center p-4 ">
                <div class="w-full max-w-3xl bg-white rounded-sm shadow-sm max-h-[80vh] space-y-5 p-5">
                    <div class="flex items-center justify-between border-b border-gray-200 pb-2">
                        <h2 class="text-gray-700 text-xl font-medium">
                            View Expense Details
                        </h2>
                        <button @click="closeViewModal"
                            type="button"
                            class="text-gray-700 text-xl cursor-pointer">
                            <X class="w-5 h-5"/>
                        </button>
                    </div>
                    <table class="w-full text-xs text-left">
                        <thead class="border-b border-gray-200 align-middle text-center">
                            <tr>
                                <td class="px-2 py-2 font-medium">#</td>
                                <td class="px-2 py-2 font-medium">Category</td>
                                <td class="px-2 py-2 font-medium">Expense Item</td>
                                <td class="px-2 py-2 font-medium">Amount</td>
                                <td class="px-2 py-2 font-medium">Description</td>
                                <td class="px-2 py-2 font-medium">Actions</td>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-200">
                            <tr v-for="(line, index) in viewExpense?.lines ?? []" :key="line.id" class="text-gray-500 text-center">
                                <td class="px-2 py-2 font-medium">{{ index + 1 }}</td>
                                <td class="px-2 py-2 font-medium">{{ line.category_name }}</td>
                                <td class="px-2 py-2 font-medium">{{ line.item_name }}</td>
                                <td class="px-2 py-2 font-medium">{{formatMoney( line.amount) }}</td>
                                <td class="px-2 py-2 font-medium">{{ line.description }}</td>
                                <td class="px-2 py-2 ">
                                    <div class="flex items-center justify-center ">
                                        <button type="button"
                                            @click="editItem(line)"
                                            class="cursor-pointer bg-[#D27D2D] text-white px-2 py-2 rounded-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-[#D27D2D] focus:ring-offset-2">
                                            <SquarePen class="w-4 h-4"/>
                                        </button>
                                        <button type="button"
                                            @click="confirmViewDelete(line)"
                                            class="cursor-pointer bg-red-500 text-white px-2 py-2 rounded-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2">
                                            <Trash2 class="w-4 h-4"/>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                     <div class="flex items-center justify-end border-t border-gray-200 mt-2 pt-2">
                            <button type="button"
                                @click="closeViewModal"
                                class="px-4 py-3 rounded-sm shadow-sm bg-red-700 cursor-pointer text-white text-xs">
                                Cancel
                            </button>
                        </div>
                </div>
            </div>
            <!--delete modal for the view modal-->
            <div v-if="showDeleteModal"
                class="fixed inset-0 top-0 z-70 flex items-center justify-center bg-black/50 backdrop-md p-4">
                <div class="w-full max-w-xl max-h-[80vh] space-y-4 p-5 bg-white rounded-sm shadow-sm">
                    <div class="flex items-center justify-between border-b border-gray-200 pb-2">
                        <h2 class="text-gray-700 text-xl font-medium">
                            Delete Expense Item
                        </h2>
                        <button type="button"
                            class="text-gray-400 cursor-pointer hover:text-gray-700 text-xl"
                            @click="cancelViewDelete">
                            <X class="w-4 h-4"/>
                        </button>
                    </div>
                    <div class="p-4">
                        <h3 class="text-gray-500 text-sm font-medium mb-2 gap-2">
                            Are you sure you want to delete this Expense Item
                            <span class="text-gray-700 text-xl">
                                {{ itemToDelete?.item_name }}
                            </span>?
                            This Action can not be undone.
                        </h3>
                    </div>
                    <div class="flex items-center justify-end gap-2 border-t border-gray-200 mt-4 pt-4">
                        <button type="button"
                            @click="cancelViewDelete"
                            class="px-4 py-2 text-xs border border-gray-300 rounded-sm cursor-pointer shadow-sm text-white bg-gray-500">
                            Cancel
                        </button>
                        <button type="button"
                            @click="confirmViewDelete(itemToDelete.id)"
                            :disabled="deleting"
                            class="px-4 py-2 text-xs bg-red-500 text-white rounded-sm cursor-pointer shadow-sm hover:bg-red-700 flex items-center justify-center gap-2">
                            <CircleCheck class="w-4 h-4"/> 
                            {{ deleting ? 'Deleting...':'Yes, Delete' }}
                        </button>
                    </div>
                </div>
            </div>
            <!--delete modal for the expense table-->
            <div v-if="showDeleteTableModal" class="fixed inset-0 top-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-md">
                <div class="bg-white w-full max-h-[80vh] space-y-4 p-5 rounded-sm shadow-sm max-w-2xl">
                    <div class="flex items-center justify-between border-b border-gray-200 pb-2">
                        <h3 class="text-gray-700 text-xl font-medium">
                            Delete Expense Transaction
                        </h3>
                        <button type="button"
                            @click="cancelTableModal">
                            <X class="text-gray-400 cursor-pointer hover:text-gray-700"/>
                        </button>
                    </div>

                    <div class="p-4">
                        <h3 class="text-gray-500 font-medium mb-2 gap-2 text-sm">
                            Are you sure, you want to delete this transaction
                            <span class="text-xl text-red-700">
                                {{ transactionToDelete?.expenseID }}
                            </span>?
                            This action can not be undone. Proceed with caution!.
                        </h3>
                        <div class="flex items-center justify-end gap-2 border-t border-gray-200 mt-2 pt-2">
                            <button type="button"
                                @click="cancelTableModal"
                                class="px-4 py-2 text-xs border border-gray-300 rounded-sm cursor-pointer shadow-sm text-white bg-gray-500">
                                Cancel
                            </button>
                            <button type="button"
                                @click="confirmTableDelete(transactionToDelete.id)"
                                :disabled="deleting"
                                class="px-4 py-2 text-xs bg-red-500 text-white rounded-sm cursor-pointer shadow-sm hover:bg-red-700 flex items-center justify-center gap-2">
                                <CircleCheck class="w-4 h-4"/> 
                                {{ deleting ? 'Deleting...':'Yes, Delete' }}
                            </button>
                        </div>
                    </div>
                </div>

            </div>
            <!--edit form-->
            <div v-if="showEditModal" class="fixed inset-0 top-0 bg-black/50 z-60 backdrop-md flex items-center justify-center p-4">
                <div class="bg-white rounded-sm shadow-sm w-full max-w-2xl max-h-[80vh] space-y-4 p-5">
                    <div class="flex items-center justify-between border-b border-gray-200 pb-2">
                        <h2 class="text-gray-700 text-xl">Edit Expense Details</h2>
                        <button type="button"
                            @click="cancelEdit"
                            class="text-gray-500 text-xl">
                            <X class="w-4 h-4"/>
                        </button>
                    </div>
                    <form @submit.prevent="">
                        <div class="grid grid-cols-3 gap-4">
                            <div>
                                <label for="category" class="block text-gray-600 text-sm mb-1 font-medium">Expense Category</label>
                                <select
                                    id="category" 
                                    @change="form.item_name = ''"
                                    v-model=form.category_name 
                                    class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                                    <option disabled value="">Select category</option>
                                    <option v-for="category in categoryExpenses"
                                        :key="category.id"
                                        :value="category.category_name">
                                        {{ category.category_name }}
                                    </option>
                                </select>
                            </div>
                            <div>
                                <label for="item_name" class="block text-gray-600 text-sm mb-1 font-medium">Expense Item</label>
                                <select 
                                    id="item_name" 
                                    v-model=form.item_name 
                                    class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                                    <option value="">Select Item</option>
                                    <option v-if="form.category_name && filteredExpenseItems.length === 0">
                                        List is Empty
                                    </option>
                                    <option v-else v-for="item in filteredExpenseItems"
                                    :key="item.id"
                                    :value="item.item_name">
                                        {{ item.item_name }}
                                    </option>
                                </select>
                            </div>
                            <div>
                                <label for="category" class="block text-gray-600 text-sm mb-1 font-medium">Expense Amount</label>
                                <input type="number" 
                                    id="amount" 
                                    v-model="form.amount" 
                                    class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                            </div>
                        </div>
                         <div class="mt-2 grid grid-cols-1 ">
                                <label for="category" class="block text-gray-600 text-sm mb-1 font-medium">Expense Description</label>
                                <textarea row="2"
                                    id="description" 
                                    v-model=form.description
                                    class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
                                </textarea>
                            </div>
                            <div class="flex items-center justify-end gap-2 border-t border-gray-200 mt-4 pt-4">
                                <button type="button"
                                    @click="cancelEdit"
                                    class="px-4 py-3 rounded-sm shadow-sm text-white bg-gray-500 text-xs ">
                                    Cancel
                                </button>
                                <button type="submit"
                                    disabled="saving"
                                    class="shadow-sm px-4 py-3 text-xs text-white bg-red-600 rounded-sm cursor-pointer flex items-center justify-center gap-2 border border-gray-200 ">
                                    <CircleCheck class="w-4 h-4 "/> Save
                                </button>
                            </div>
                    </form>
                </div>
            </div>
        </div>
    </div>
</template>
