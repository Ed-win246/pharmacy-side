<script setup>
import { BadgeDollarSign, CircleCheck, Trash2,X } from 'lucide-vue-next';
import {ref,onMounted, computed,watch,reactive} from 'vue';
import toast from '@tsirosgeorge/toastnotification';
import api from '@/lib/api';


const categoryExpenses = ref([])
const paymentOptions = ref([])
const Items = ref([])
const itemToDelete = ref(null)
const deleting = ref(false)
const showDeleteModal = ref(false)
const cartItems = ref([])
const saving = ref(false)


//selected category and item
const selectedCategory = ref('')
const selectedItem = ref('')

//reactive state for form data
const form = reactive({
    amount:'',
    description:''
})

 onMounted(async ()=>{
   await Promise.all([
        fetchCategoryExpenses(),
        fetchItems(),
        fetchPaymentOptions(),
        fetchCart(),
    ])
 })

async function fetchCategoryExpenses(){
    try{
        const {data} = await api.get('/expense-category');
        categoryExpenses.value = data;
    }catch(error){
        console.error('Error fetching expense categories',error);
        toast.error('Failed to fetch expense categories');
    }
}

async function fetchPaymentOptions(){
    try{
        const {data} = await api.get('/paymentOptions');
        paymentOptions.value = data;
    }catch(error){
        console.error('Failed to fetch payment options',error);
        toast.error('Failed to fetch payment options');
    }
}

async function fetchItems(){
    try{
        const {data} = await api.get('/expense-items');
        Items.value = data;
    }catch(error){
        console.error('Error fetching expense items',error);
        toast.error('Failed to fetch expense items');
    }
}

//fetching saved cart from the backend
async function fetchCart() {
    try {
        const { data } = await api.get('/expense-cart-items');
        cartItems.value = data;
    } catch (error) {
        console.error('Failed to fetch expense cart', error);
        toast.error('Failed to fetch expense cart');
    }
}


function removeItem(item){
    itemToDelete.value = item
    showDeleteModal.value = true
}
function cancelDelete(){
    showDeleteModal.value = false
    itemToDelete.value = null
}
//delete function tshould send a delete call to the backend
async function deleteItem(item) {
    if (!item) {
        toast.error('Select an expense item to remove');
        return;
    }

    try {
        await api.delete(`/expense-cart-items/${item.id}`);
        await fetchCart();
        cancelDelete();
        toast.success('Expense removed from cart');
    } catch (error) {
        console.error('Failed to remove expense from cart', error);
        toast.error('Failed to remove expense from cart');
    }
}

//selected item
const filteredItems = computed(()=> 
    Items.value.filter(item =>
        item.category_name === selectedCategory.value
    )
)
//watcher to clear the old item
watch(selectedCategory, ()=>{
    selectedItem.value = ''
})

function resetFrom(){
    selectedCategory.value = '';
    selectedItem.value = '';
    form.amount = '';
    form.description = '';
}

async function addItemToCart() {
    if (
        !selectedCategory.value ||
        !selectedItem.value ||
        !form.amount ||
        !form.description.trim()
    ) {
        toast.error('Please fill in all the fields');
        return;
    }

    if (Number(form.amount) <= 0) {
        toast.error('Enter an amount greater than 0 to proceed');
        return;
    }

    const item = Items.value.find(
        item => String(item.id) === String(selectedItem.value)
    );

    if (!item) {
        toast.error('Please select a valid expense item');
        return;
    }

    try {
        await api.post('/expense-cart-items', {
            item_id: Number(selectedItem.value),
            amount: Number(form.amount),
            description: form.description.trim(),
        });

        await fetchCart();
        resetFrom();
        toast.success(`Added ${item.item_name} to Cart`);
    } catch (error) {
        console.error('Failed to add expense to cart', error);
        toast.error('Failed to add expense to cart');
    }
}
//payment logic
function todayLocal(){
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
const today = todayLocal();
const paymentForm = reactive({
    amountPaid: '',
    paymentOption:'',
    paymentDate: today
})
//total amount computed property 
const totalAmount = computed(() =>
  cartItems.value.reduce(
    (total, item) => total + Number(item.amount || 0),
    0
  )
)

//fucntion to make a submission
async function submitExpense(){
    if(cartItems.value.length === 0){
        toast.error('Add atleast one expense to submit');
        return;
    }

    const amountPaid = Number(paymentForm.amountPaid);

    if(!amountPaid ){
        toast.error('Amount To Pay cannot be Empty ');
        return;
    }
    if(amountPaid <=0){
        toast.error('Amount cant be less than 0');
        return;
    }

    if(amountPaid > totalAmount){
        toast.error('Amount cannot exceed the actual amount');
        return;
    }

    if(!paymentForm.paymentOption ){
        toast.error('Enter a payment method to proceed');
        return;
    }
    saving.value = true;
    try{
        const {data} = await api.post('/expense-cart-items/submit',{
            amount_paid: amountPaid,
            payment_option: paymentForm.paymentOption,
            pay_date: paymentForm.paymentDate,
        });
            // The backend has saved the expense and cleared its draft cart.
        cartItems.value = [];
        paymentForm.amountPaid = '';
        paymentForm.paymentOption = '';
        toast.success(
            `Expense submitted. Remaining balance: ${data.balance}`
        );
    }catch(error){
        console.error('Failed to submit Expense Items',error);
        toast.error('Failed to submit Expense Items');
    }finally{
        saving.value = false;
    }
}
</script>
<template>
    <div class="h-screen w-full overflow-hidden">
        <div class="h-full  max-auto pb-5 p-2">
            <div class="flex items-center justify-between  px-2 py-1 mb-4">
                <div>
                    <h2 class="font-medium uppercase flex items-center gap-2">Add Expenses</h2>
                </div>
                <div class="font-medium text-sm">
                    <router-link to="/dashboard" class="cursor-pointer">Dashboard</router-link>
                    <span class="text-gray-500 text-xs">/ Expenses</span>
                </div>
            </div>

            <!--expense form on the left and the cart on the right-->
            <div class="grid grid-cols-1 items-start gap-3 lg:grid-cols-[1fr_2fr] pl-3 pr-3 pt-6 pb-4 bg-white rounded-xs">
                <!--left form-->
                <div class="bg-white rounded-sm p-5 border border-gray-300 shadow-2xl">
                    <form @submit.prevent="addItemToCart" class="space-y-4">
                        <div>
                            <label for="category" class="block text-sm font-medium text-gray-700 ">Expense Category</label>
                            <select id="category" value="category" v-model="selectedCategory" class="mt-1 w-full rounded-sm border border-gray-300 px-4 py-2 text-sm">
                                <option value="" class="text-gray-400">Select Category</option>
                                <option v-for="category in categoryExpenses" 
                                    :key="category.id" 
                                    :value="category.category_name" >
                                    {{ category.category_name }}
                                </option>   
                            </select>
                        </div>
                        <div>
                            <label for="item" class="block text-sm font-medium text-gray-700 ">Expense Item</label>
                            <select id="item" value="item" v-model="selectedItem" class="mt-1 w-full rounded-sm border border-gray-300 px-4 py-2 text-sm">
                                <option value="" class="text-gray-400">Select Item</option>
                                <option v-if="filteredItems.length === 0">
                                    List is Empty
                                </option>
                                <option v-else
                                v-for="item in filteredItems" 
                                    :key="item.id" 
                                    :value="item.id" >
                                    {{ item.item_name }}
                                </option>   
                            </select>
                        </div>
                        <div>
                            <label for="amount" class="block text-sm font-medium text-gray-700 ">Expense Amount</label>
                            <input v-model="form.amount"
                            type="number"
                            id="amount"
                            value="amount"
                            min="1"
                            step="1"
                            placeholder="0" class="mt-1 w-full rounded-sm border border-gray-300 px-4 py-2 text-sm">
                        </div>
                           <div>
                            <label for="description" class="block text-sm font-medium text-gray-700 ">Description</label>
                            <textarea id="description" v-model="form.description" 
                                rows = "2" 
                                placeholder="Describe expense item"
                                class="mt-1 w-full rounded-sm border border-gray-300 px-4 py-2 text-sm placeholder:text-xs">
                            </textarea>
                        </div>
                        <div >
                            <button type="submit" 
                                class="w-full text-xs bg-green-600 hover:bg-green-700 rounded-sm items-center justify-center flex gap-2 px-5 py-2 text-white font-medium cursor-pointer">
                                <CircleCheck class="w-4 h-4 "/>
                                Submit
                            </button>
                        </div>
                    </form>.
                </div>
                <!--cart form-->
                <div>
                    <div v-if="cartItems.length === 0" 
                        class="border border-gray-200 rounded-sm p-10 bg-gray-100 flex flex-col space-y-3 items-center justify-center min-h-[240px]">
                        <div class="text-green-400 rounded-full p-4 bg-white shadow-lg">
                            <BadgeDollarSign/>
                        </div>
                        <p class="font-medium text-lg text-gray-700 ">No Expense Added Yet</p>
                        <p class="text-gray-500 font-medium text-xs max-w-sm">Start by adding an expense to your List</p>
                    </div>
                    <!--add expense items here-->
                    <div v-else class="bg-white border border-gray-200 overflow-hidden rounded-sm shadow-xl">
                        <div class="overflow-x-auto">
                            <table class="text-left w-full text-xs">
                                <thead class="text-gray-800 text-sm ">
                                    <tr class="border-b border-gray-200 ">
                                        <th class="px-2 py-6 font-medium">#</th>
                                        <th class="px-2 py-6 font-medium">Category</th>
                                        <th class="px-2 py-6 font-medium">Expense Name</th>
                                        <th class="px-2 py-6 font-medium">Amount</th>
                                        <th class="px-2 py-6 font-medium">Description</th>
                                        <th class="px-2 py-6 font-medium">Remove</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-slate-100 text-gray-600 bg-gray-100">
                                    <tr v-for="(it,index) in cartItems" :key="it.id">
                                        <td class="px-4 py-3 font-medium">{{ index + 1 }}</td>
                                        <td class="px-4 py-3 font-medium">{{ it.category_name }}</td>
                                        <td class="px-4 py-3 font-medium">{{ it.item_name}}</td>
                                        <td class="px-4 py-3 font-medium">{{ it.amount }}</td>
                                        <td class="px-4 py-3 font-medium">{{ it.description }}</td>
                                        <td class="px-4 py-3 font-medium">
                                            <button @click="removeItem(it)" 
                                                class="text-white bg-red-500 px-2 py-1.5 rounded-sm hover:bg-red-700 cursor-pointer">
                                                <Trash2 class="w-4 h-4"/>
                                            </button>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <div class="border-t border-gray-200 p-4 space-y-4 text-sm">
                            <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                <div>
                                    <label for="total" class="block text-xs font-medium text-gray-700 ">Total Amount</label>
                                    <input type="text"
                                    id="total" 
                                    :value = "totalAmount.toFixed(2)"
                                    readonly
                                    class="mt-1 border border-gray-300 rounded-sm text-sm px-4 py-2 w-full bg-gray-100 text-gray-700">
                                </div>
                                <div>
                                    <label for="paid" class="block text-xs font-medium text-gray-700">Amount Paid</label>
                                    <input type="number"
                                    min="1"
                                    id="paid"
                                    step="1"
                                    v-model="paymentForm.amountPaid"
                                    placeholder="Enter amount to pay"
                                    class="mt-1 border border-gray-300 rounded-sm text-sm px-4 py-2 w-full placeholder:text-xs">
                                </div>
                                <div>
                                    <label for="option" class="block text-xs font-medium text-gray-700 ">Payment Method</label>
                                    <select name="option"
                                         id="option" 
                                        v-model="paymentForm.paymentOption" 
                                        class="mt-1 border border-gray-300 rounded-sm text-xs px-4 py-2 w-full">
                                        <option value="" class="">Select Method</option>
                                        <option  v-for="method in paymentOptions" 
                                        :key="method.name"
                                        :value="method.name">
                                        {{ method.name }}
                                        </option>
                                    </select>
                                </div>
                                <div>
                                    <label for="payDate" class="block text-xs font-medium text-gray-700">Pay Date</label>
                                    <input type="date"
                                    id="payDate"
                                    v-model="paymentForm.paymentDate"
                                    :min="today"
                                    class="mt-1 border border-gray-300 rounded-sm text-xs px-4 py-2 w-full">
                                </div>
                                <div class="flex justify-end sm:col-start-3">
                                    <button @click="submitExpense"
                                    type="button"
                                    class="mt-6 flex items-center justify-center gap-2 rounded-sm bg-green-600 px-4 py-2 whitespace-nowrap text-sm font-medium text-white transition hover:bg-green-700 disabled:opacity-50 cursor-pointer">
                                    <CircleCheck class="h-4 w-4 shrink-0 " aria-hidden="true" />
                                    {{ saving? 'Saving...':'Submit & Exit' }}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
              <!--delete modal-->
            <div v-if="showDeleteModal" class="fixed inset-0 top-0 z-50 bg-black/50 backdrop-md flex items-center justify-center p-4">
                <div class="w-full max-w-3xl p-5 bg-white space-y-4 max-h-[80vh] overflow-y-auto">
                    <div class="flex items-center justify-between border-b border-gray-200 pb-2">
                        <h2 class="text-xl font-medium">Delete Expense Item</h2>
                        <button @click="cancelDelete"
                            class="text-xl text-gray-500 cursor-pointer">
                            <X class="w-6 h-6 "/>
                        </button>
                    </div>
                    <div class="p-4">
                        <p class="text-sm mb-2 text-gray-500 font-medium">
                            Are you sure you want to delete this expense item? 
                            <span class="text-xl text-gray-700 font-semibold">
                                {{ itemToDelete?.item_name }}
                            </span>
                            This action cannot be undone.
                            Please confirm if you want to proceed with this action.
                        </p>
                        <div class="flex items-center justify-end border-t border-gray-200 gap-4 pt-4">
                            <button @click="cancelDelete"
                                type="button"
                                class="rounded-sm bg-gray-600 text-white px-4 py-2 text-xs font-semibold cursor-pointer shadow-sm">
                                Cancel
                            </button>
                            <button @click="deleteItem(itemToDelete)"
                                type="button"
                                :disabled="deleting"
                                class="rounded-sm px-4 py-2 text-white font-semibold text-xs cursor-pointer shadow-sm bg-red-600 flex items-center justify-center gap-2">
                                <Trash2 class="w-4 h-4"/>{{ deleting ? 'Deleting...':'Yes' }}
                            </button>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    </div>
</template>
