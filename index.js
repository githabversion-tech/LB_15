// =======================
// 1. STORE
// =======================
class Store {
  constructor(reducer, initialState) {
    this.reducer = reducer;
    this.state = initialState;
    this.listeners = [];
  }

  getState() {
    return this.state;
  }

  dispatch(action) {
    this.state = this.reducer(this.state, action);
    this.listeners.forEach(listener => listener());
  }

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }
}

// =======================
// 2. ACTIONS
// =======================
const ADD_TODO = "ADD_TODO";
const TOGGLE_TODO = "TOGGLE_TODO";
const DELETE_TODO = "DELETE_TODO";

let nextId = 1;

function addTodo(text) {
  return {
    type: ADD_TODO,
    payload: { id: nextId++, text }
  };
}

function toggleTodo(id) {
  return {
    type: TOGGLE_TODO,
    payload: id
  };
}

function deleteTodo(id) {
  return {
    type: DELETE_TODO,
    payload: id
  };
}

// =======================
// 3. REDUCER
// =======================
const initialState = {
  todos: []
};

function todoReducer(state = initialState, action) {
  switch (action.type) {
    case ADD_TODO:
      return {
        ...state,
        todos: [...state.todos, {
          id: action.payload.id,
          text: action.payload.text,
          completed: false
        }]
      };

    case TOGGLE_TODO:
      return {
        ...state,
        todos: state.todos.map(todo =>
          todo.id === action.payload
            ? { ...todo, completed: !todo.completed }
            : todo
        )
      };

    case DELETE_TODO:
      return {
        ...state,
        todos: state.todos.filter(todo => todo.id !== action.payload)
      };

    default:
      return state;
  }
}

const store = new Store(todoReducer, initialState);

// =======================
// 4. SELECTORS
// =======================
function selectTodos(state) {
  return state.todos;
}

function selectTodoById(state, id) {
  return state.todos.find(todo => todo.id === id);
}

// =======================
// 5. BASE COMPONENT
// =======================
class Component {
  constructor(props = {}) {
    this.props = props;
    this.element = null;
  }

  mount(container) {
    this.element = this.render();
    container.appendChild(this.element);
    if (this.didMount) this.didMount();
  }

  unmount() {
    if (this.willUnmount) this.willUnmount();
    this.element.remove();
  }

  update() {
    const newElement = this.render();
    this.element.replaceWith(newElement);
    this.element = newElement;
  }
}

// =======================
// 6. COMPONENTS
// =======================

// Add Todo Form
class AddTodoForm extends Component {
  render() {
    const form = document.createElement("form");

    const input = document.createElement("input");
    input.placeholder = "New todo";

    const button = document.createElement("button");
    button.textContent = "Add";

    form.onsubmit = (e) => {
      e.preventDefault();
      if (input.value.trim()) {
        store.dispatch(addTodo(input.value));
        input.value = "";
      }
    };

    form.appendChild(input);
    form.appendChild(button);

    return form;
  }
}

// Todo List
class TodoList extends Component {
  didMount() {
    this.unsubscribe = store.subscribe(() => this.update());
  }

  willUnmount() {
    this.unsubscribe();
  }

  render() {
    const todos = selectTodos(store.getState());
    const div = document.createElement("div");

    todos.forEach(todo => {
      const item = document.createElement("div");

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = todo.completed;
      checkbox.onchange = () => {
        store.dispatch(toggleTodo(todo.id));
      };

      const link = document.createElement("a");
      link.href = `#/todo/${todo.id}`;
      link.textContent = todo.text;
      link.style.margin = "0 10px";

      const delBtn = document.createElement("button");
      delBtn.textContent = "Delete";
      delBtn.onclick = () => {
        store.dispatch(deleteTodo(todo.id));
      };

      item.appendChild(checkbox);
      item.appendChild(link);
      item.appendChild(delBtn);

      div.appendChild(item);
    });

    return div;
  }
}

// =======================
// 7. PAGES
// =======================

class TodoListPage extends Component {
  didMount() {
    this.unsubscribe = store.subscribe(() => this.update());
  }

  willUnmount() {
    this.unsubscribe();
  }

  render() {
    const div = document.createElement("div");

    const title = document.createElement("h1");
    title.textContent = "Todo List";

    const form = new AddTodoForm();
    const list = new TodoList();

    const formEl = form.render();
    const listEl = list.render();

    div.appendChild(title);
    div.appendChild(formEl);
    div.appendChild(listEl);

    return div;
  }
}

class TodoDetailPage extends Component {
  constructor(props) {
    super(props);
    this.id = props.id;
  }

  didMount() {
    this.unsubscribe = store.subscribe(() => this.update());
  }

  willUnmount() {
    this.unsubscribe();
  }

  render() {
    const todo = selectTodoById(store.getState(), Number(this.id));
    const div = document.createElement("div");

    const back = document.createElement("a");
    back.href = "#/";
    back.textContent = "← Back";

    div.appendChild(back);
    div.appendChild(document.createElement("br"));

    if (!todo) {
      div.appendChild(document.createTextNode("Todo not found"));
      return div;
    }

    const title = document.createElement("h2");
    title.textContent = todo.text;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = todo.completed;
    checkbox.onchange = () => {
      store.dispatch(toggleTodo(todo.id));
    };

    div.appendChild(title);
    div.appendChild(checkbox);

    return div;
  }
}

// =======================
// 8. ROUTER
// =======================
class HashRouter {
  constructor(routes) {
    this.routes = routes;
    window.addEventListener("hashchange", () => this.handleRoute());
    this.handleRoute();
  }

  handleRoute() {
    const hash = location.hash.slice(1) || "/";

    for (let route in this.routes) {
      const match = hash.match(this.routes[route].regex);
      if (match) {
        this.routes[route].component(match);
        return;
      }
    }
  }
}

// =======================
// 9. APP START
// =======================
const root = document.getElementById("app");
let currentPage = null;

function renderPage(PageClass, props = {}) {
  if (currentPage) currentPage.unmount();
  currentPage = new PageClass(props);
  currentPage.mount(root);
}

const router = new HashRouter({
  home: {
    regex: /^\/$/,
    component: () => renderPage(TodoListPage)
  },
  todo: {
    regex: /^\/todo\/(\d+)$/,
    component: (match) => renderPage(TodoDetailPage, { id: match[1] })
  }
});