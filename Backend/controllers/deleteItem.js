import sendResponse from "../utils/sendResponse.js";
import HTTP_STATUS from "../utils/constants.js";
import { deleteSource } from "../services/vectorStore.js";

export const deleteIndexedItem = async (req, res) => {
  try {
    const { id, type } = req.body;
    if (!id || !type) {
      return sendResponse(res, HTTP_STATUS.BAD_REQUEST, false, "Source id and type are required");
    }

    const result = await deleteSource(String(req.user._id), type, id);
    return sendResponse(res, HTTP_STATUS.OK, true, "Deleted successfully", result);
  } catch (error) {
    console.error(error);
    return sendResponse(res, HTTP_STATUS.INTERNAL_SERVER_ERROR, false, "Error deleting");
  }
};
