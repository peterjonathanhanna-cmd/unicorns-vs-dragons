// Copyright (c) 2026 Endel Dreyer.
//
// This software is released under the MIT License.
// https://opensource.org/license/MIT
//
// colyseus.js@0.18.10
'use strict';

var tslib = require('tslib');

/// <reference path="../typings/cocos-creator.d.ts" />
/**
 * We do not assign 'storage' to window.localStorage immediatelly for React
 * Native compatibility. window.localStorage is not present when this module is
 * loaded.
 */
let storage;
function getStorage() {
    if (!storage) {
        try {
            storage = (typeof (cc) !== 'undefined' && cc.sys && cc.sys.localStorage)
                ? cc.sys.localStorage // compatibility with cocos creator
                : window.localStorage; // RN does have window object at this point, but localStorage is not defined
        }
        catch (e) {
            // ignore error
        }
    }
    if (!storage && typeof (globalThis.indexedDB) !== 'undefined') {
        storage = new IndexedDBStorage();
    }
    if (!storage) {
        // mock localStorage if not available (Node.js or RN environment)
        storage = {
            cache: {},
            setItem: function (key, value) { this.cache[key] = value; },
            getItem: function (key) { return this.cache[key]; },
            removeItem: function (key) { delete this.cache[key]; },
        };
    }
    return storage;
}
function setItem(key, value) {
    bestEffort(() => getStorage().setItem(key, value));
}
function removeItem(key) {
    bestEffort(() => getStorage().removeItem(key));
}
function getItem(key, callback) {
    const value = getStorage().getItem(key);
    if (typeof (Promise) === 'undefined' || // old browsers
        !(value instanceof Promise)) {
        // browser has synchronous return
        callback(value);
    }
    else {
        // IndexedDB: a failed read restores nothing, keeping a value assigned meanwhile
        value.then((id) => callback(id), noop);
    }
}
/**
 * Persisting is best-effort: storage that's denied (e.g. a sandboxed document
 * without `allow-same-origin`) or full must not fail sign-in or sign-out,
 * whether the backend throws or rejects.
 */
function bestEffort(write) {
    try {
        const pending = write();
        if (pending instanceof Promise) {
            pending.catch(noop);
        }
    }
    catch (e) { }
}
function noop() { }
/**
 * When running in a Web Worker, we need to use IndexedDB to store data.
 */
class IndexedDBStorage {
    constructor() {
        this.dbPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open('_colyseus_storage', 1);
            request.onupgradeneeded = () => request.result.createObjectStore('store');
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }
    tx(mode, fn) {
        return tslib.__awaiter(this, void 0, void 0, function* () {
            const db = yield this.dbPromise;
            const store = db.transaction('store', mode).objectStore('store');
            return fn(store);
        });
    }
    setItem(key, value) {
        return this.tx('readwrite', store => store.put(value, key)).then();
    }
    getItem(key) {
        return tslib.__awaiter(this, void 0, void 0, function* () {
            const request = yield this.tx('readonly', store => store.get(key));
            return new Promise((resolve, reject) => {
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
        });
    }
    removeItem(key) {
        return this.tx('readwrite', store => store.delete(key)).then();
    }
}

exports.getItem = getItem;
exports.removeItem = removeItem;
exports.setItem = setItem;
//# sourceMappingURL=Storage.cjs.map
